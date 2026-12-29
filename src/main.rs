//! pack <firefox folder> <out folder>: Mozilla's finished Firefox becomes Porcelain's browser.
//! Nothing is compiled: Firefox's interface files are cut down, changed and joined by ours.
mod edit;
mod icons;
mod jar;
mod lists;

use jar::Entry;
use std::{env, error::Error, fs, path::Path};

pub type Res<T> = Result<T, Box<dyn Error>>;

#[derive(Default)]
struct Recipe {
    cut: [Vec<String>; 2],
    keep: Vec<String>,
    addons: Vec<String>,
    files: Vec<String>,
    prefs: String,
}

const JARS: [&str; 2] = ["browser/omni.ja", "omni.ja"];

fn recipe(s: &str) -> Res<Recipe> {
    let mut r = Recipe::default();
    for l in s.lines().map(str::trim).filter(|l| !l.is_empty() && !l.starts_with('#')) {
        let (k, v) = l.split_once(' ').ok_or_else(|| format!("bad line: {l}"))?;
        match k {
            "file" => r.files.push(v.into()),
            "browser" => r.cut[0].push(v.into()),
            "toolkit" => r.cut[1].push(v.into()),
            "keep" => r.keep.push(v.into()),
            "addon" => r.addons.push(v.into()),
            "pref" => {
                let (n, v) = v.split_once(' ').ok_or("setting without a value")?;
                r.prefs += &format!("pref(\"{n}\", {v});\n")
            }
            _ => return Err(format!("bad line: {l}").into()),
        }
    }
    Ok(r)
}

fn copy(from: &Path, to: &Path) -> Res<()> {
    fs::create_dir_all(to)?;
    for f in fs::read_dir(from)? {
        let f = f?;
        let t = to.join(f.file_name());
        if f.file_type()?.is_dir() { copy(&f.path(), &t)? } else { fs::copy(f.path(), t)?; }
    }
    Ok(())
}

/// Every file under `from`, as entries under `to`.
fn add(es: &mut Vec<Entry>, from: &Path, to: &str) -> Res<()> {
    let mut fs: Vec<_> = fs::read_dir(from)?.collect::<Result<_, _>>()?;
    fs.sort_by_key(|f| f.file_name());
    for f in fs {
        let name = f.file_name().into_string().map_err(|_| "bad file name")?;
        if name.starts_with('.') {
            continue;
        }
        let to = format!("{to}/{name}");
        if f.file_type()?.is_dir() { add(es, &f.path(), &to)? } else { put(es, to, fs::read(f.path())?) }
    }
    Ok(())
}

fn put(es: &mut Vec<Entry>, name: String, data: Vec<u8>) {
    match es.iter_mut().find(|e| e.name == name) {
        Some(e) => e.set(data),
        None => es.push(Entry::new(name, data)),
    }
}

/// `Name = value` out of an ini file.
fn ini<'a>(s: &'a str, k: &str) -> Res<&'a str> {
    s.lines().find_map(|l| l.strip_prefix(k)?.strip_prefix('=')).ok_or_else(|| format!("no {k}").into())
}

/// The kit draws into a page. In the browser's window it draws into closed-off corners (shadow roots), so
/// it gets a `document` of its own, and its styles come along as text with the design's values inside.
fn window_kit(look: &Path) -> Res<String> {
    let read = |f: &str| fs::read_to_string(look.join(f));
    let mut s = String::from("/* Made by pack from look/. */\nthis.makeKit = (document, addEventListener, removeEventListener) => {\n");
    for f in ["icons.js", "liquid.js", "kit.js"] {
        s += &read(f)?;
        s.push('\n');
    }
    s += "return { Kit, h, iconShapes, close, still };\n};\nthis.kitStyles = `";
    let mut css = String::new();
    for f in ["tokens.css", "look.css", "kit.css"] {
        css += &no_fonts(&read(f)?).replace(":root", ".porcelain");
    }
    let css = css.replace('\\', "\\\\").replace('`', "\\`").replace("${", "\\${");
    Ok(s + &css + "`;\n")
}

/// The fonts come with the system.
fn no_fonts(css: &str) -> String {
    css.lines().filter(|l| !l.starts_with("@font-face")).map(|l| format!("{l}\n")).collect()
}

/// The design's values for the window itself, without the names Firefox uses for its own.
fn window_tokens(look: &Path) -> Res<String> {
    const TAKEN: [&str; 6] = ["--button-padding", "--font-family", "--line-height", "--space-large", "--space-medium", "--space-small"];
    let s = fs::read_to_string(look.join("tokens.css"))? + &fs::read_to_string(look.join("look.css"))?;
    Ok(s.lines().filter(|l| !TAKEN.iter().any(|t| l.trim_start().strip_prefix(t).is_some_and(|r| r.starts_with(':')))).map(|l| format!("{l}\n")).collect())
}

/// The same for the pages Firefox made, which only know the system's light or dark.
fn their_tokens(look: &Path) -> Res<String> {
    let (mut dark, mut o) = (false, String::new());
    for l in window_tokens(look)?.lines() {
        match l {
            "[data-mode=\"dark\"] {" => { dark = true; o += "@media (prefers-color-scheme: dark) { :root {\n" }
            "}" if dark => { dark = false; o += "}}\n" }
            _ => { o += l; o += "\n" }
        }
    }
    if o.contains("(prefers-color-scheme: dark)") { Ok(o) } else { Err("no dark colors in the tokens".into()) }
}

fn main() -> Res<()> {
    let a: Vec<String> = env::args().skip(1).collect();
    let [from, to] = &a[..] else { return Err("pack <firefox folder> <out folder>".into()) };
    let (from, to, here) = (Path::new(from), Path::new(to), Path::new("."));
    let read = |f: &str| fs::read_to_string(here.join(f)).map_err(|e| format!("{f}: {e}"));
    let (r, edits) = (recipe(&read("recipe.txt")?)?, edit::parse(&read("edits.txt")?)?);
    // Google's list of dangerous sites needs a key of our own. Without one, Firefox knows this word and leaves the list out.
    let key = env::var("GOOGLE_KEY").ok().filter(|k| !k.is_empty()).unwrap_or("no-google-safebrowsing-api-key".into());
    let called = read("brand/name")?.trim().to_string();
    if to.exists() {
        return Err(format!("{} is already there", to.display()).into());
    }
    copy(from, to)?;
    for f in &r.files {
        // Mozilla ships some files for one processor only.
        let (f, only) = f.split_once(" only ").unwrap_or((f, ""));
        if !only.is_empty() && !to.join(f).exists() {
            println!("no {f}, which comes only with {only}");
            continue;
        }
        let p = to.join(f);
        (if p.is_dir() { fs::remove_dir_all(p) } else { fs::remove_file(p) }).map_err(|e| format!("{f}: {e}"))?
    }

    let look = here.join("look");
    let shapes = icons::all(&read("look/icons.js")?)?;
    for (n, f) in JARS.iter().enumerate() {
        let p = to.join(f);
        let mut es = jar::read(&fs::read(&p)?)?;
        let before = es.len();
        for g in &r.cut[n] {
            if !es.iter().any(|e| e.name.starts_with(g.as_str())) {
                return Err(format!("{f}: nothing called {g}").into());
            }
        }
        let any = |l: &[String], e: &Entry| l.iter().any(|k| e.name.starts_with(k.as_str()));
        es.retain(|e| any(&r.keep, e) || !any(&r.cut[n], e));
        for x in edits.iter().filter(|x| (x.jar == "browser") == (n == 0)) {
            let e = es.iter_mut().find(|e| e.name == x.file).ok_or_else(|| format!("{f}: no {}", x.file))?;
            let t = edit::apply(std::str::from_utf8(&e.data)?, x)?.replace("@GOOGLE_KEY@", &key).replace("@NAME@", &called);
            e.set(t.into())
        }
        // Mozilla's files that are replaced whole.
        let over = here.join("over").join(if n == 0 { "browser" } else { "toolkit" });
        if over.is_dir() {
            let mut ours = vec![];
            add(&mut ours, &over, "")?;
            for o in ours {
                let name = o.name.trim_start_matches('/');
                let data = if name.ends_with(".svg") { o.data } else { String::from_utf8(o.data)?.replace("@NAME@", &called).into() };
                es.iter_mut().find(|e| e.name == name).ok_or_else(|| format!("{f}: no {name} to replace"))?.set(data)
            }
        }
        if n == 0 {
            let e = es.iter_mut().find(|e| e.name == "defaults/preferences/firefox.js").ok_or("no settings file")?;
            let mut d = e.data.clone();
            d.extend(b"\n");
            d.extend(colors(&r.prefs, &fs::read_to_string("look/tokens.css")?)?.as_bytes());
            e.set(d);
            let e = es.iter_mut().find(|e| e.name.ends_with("built_in_addons.json")).ok_or("no add-on list")?;
            let mut s = String::from_utf8(e.data.clone())?;
            for id in &r.addons {
                let i = s.find(&format!("{{\"addon_id\": \"{id}\"")).ok_or_else(|| format!("no add-on {id}"))?;
                let mut j = i + s[i..].find('}').ok_or("bad add-on list")? + 1;
                if s[j..].starts_with(", ") {
                    j += 2
                }
                s.replace_range(i..j, "");
            }
            e.set(s.replace("}, ]", "}]").into());

            // Ours. Pages and the window's code are for the browser alone; what error pages need too is shared.
            add(&mut es, &here.join("app/window"), "chrome/porcelain/content")?;
            add(&mut es, &here.join("app/pages"), "chrome/porcelain/content")?;
            add(&mut es, &here.join("app/shared"), "chrome/porcelain/shared")?;
            for c in ["tokens.css", "look.css", "kit.css"] {
                put(&mut es, format!("chrome/porcelain/shared/{c}"), no_fonts(&read(&format!("look/{c}"))?).into())
            }
            let theirs = their_tokens(&look)?;
            let e = es.iter_mut().find(|e| e.name.ends_with("/theirs-pages.css")).ok_or("no theirs-pages.css")?;
            let (before, after) = std::str::from_utf8(&e.data)?.split_once("/* THE DESIGN'S VALUES */\n").ok_or("no place for the values in theirs-pages.css")?;
            let all = format!("{before}{theirs}{after}");
            e.set(all.into());
            put(&mut es, "chrome/porcelain/shared/their-tokens.css".into(), theirs.into());
            for c in ["icons.js", "liquid.js", "kit.js"] {
                put(&mut es, format!("chrome/porcelain/shared/{c}"), read(&format!("look/{c}"))?.into())
            }
            put(&mut es, "chrome/porcelain/content/window-kit.js".into(), window_kit(&look)?.into());
            put(&mut es, "chrome/porcelain/content/window-tokens.css".into(), window_tokens(&look)?.into());
            for (name, inside) in &shapes {
                put(&mut es, format!("chrome/porcelain/shared/icons/{name}.svg"), icons::svg(inside, 16).into())
            }
            let m = es.iter_mut().find(|e| e.name == "chrome/chrome.manifest").ok_or("no manifest")?;
            let mut d = m.data.clone();
            d.extend(b"\ncontent porcelain porcelain/content/\ncontent porcelain-shared porcelain/shared/ contentaccessible=yes\n");
            d.extend(read("app/hooks.manifest")?.as_bytes());
            m.set(d);
        }
        let o = jar::write(&es);
        println!("{f}: {before} -> {} files, {} KiB", es.len(), o.len() / 1024);
        fs::write(p, o)?;
    }

    // Mozilla's name isn't ours to use, not even for the program's file.
    fs::rename(to.join("firefox-bin"), to.join(called.to_lowercase()))?;
    copy(&here.join("beside"), to)?;
    for l in fs::read_dir(to.join("lists"))? {
        let l = l?.path();
        fs::write(&l, lists::fit(&fs::read_to_string(&l)?))?;
    }
    let old = fs::read_to_string(from.join("application.ini"))?;
    let (v, id) = (ini(&old, "Version")?, ini(&old, "BuildID")?);
    fs::write(to.join("browser/application.ini"), read("brand/application.ini")?.replace("@NAME@", &called).replace("VERSION", v).replace("BUILDID", id))?;
    Ok(())
}

/// A setting whose value is a design token gets the token's value in light mode: `--color-accent`.
fn colors(prefs: &str, tokens: &str) -> Res<String> {
    prefs.lines().map(|l| {
        let Some((a, t)) = l.split_once(", --") else { return Ok(format!("{l}\n")) };
        let t = t.trim_end_matches(");");
        let (t, on_white) = t.strip_suffix(" on white").map_or((t, false), |t| (t, true));
        let v = tokens.lines().find_map(|l| l.trim().strip_prefix("--")?.strip_prefix(t)?.strip_prefix(':')).ok_or(format!("no token {t}"))?;
        let v = v.trim().trim_end_matches(';');
        Ok(format!("{a}, \"{}\");\n", if on_white { over_white(v)? } else { v.into() }))
    }).collect()
}

/// `rgb(56 110 130 / 0.18)` as it looks on white.
fn over_white(c: &str) -> Res<String> {
    let n: Vec<f32> = c.trim_start_matches("rgb(").trim_end_matches(')').split([' ', '/']).filter(|s| !s.is_empty()).map(|s| s.parse()).collect::<Result<_, _>>()?;
    let [r, g, b, a] = n[..] else { return Err(format!("not a see-through color: {c}").into()) };
    let f = |v: f32| (v * a + 255. * (1. - a)).round() as u8;
    Ok(format!("#{:02x}{:02x}{:02x}", f(r), f(g), f(b)))
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn recipes() {
        let r = recipe("# x\npref a.b true\nbrowser chrome/x\naddon y@z\n").unwrap();
        assert!(r.prefs == "pref(\"a.b\", true);\n" && r.cut[0] == ["chrome/x"] && r.addons == ["y@z"]);
        assert!(recipe("nonsense").is_err() && recipe("what is this").is_err());
    }
    #[test]
    fn ini_lines() {
        assert_eq!(ini("[App]\nVersion=1.2\n", "Version").unwrap(), "1.2");
        assert!(ini("", "Version").is_err());
    }

    #[test]
    fn a_setting_can_be_a_token() {
        let t = "  --color-accent: #123456;\n  --color-accent: white;\n";
        assert_eq!(colors("pref(\"a\", 1);\npref(\"b\", --color-accent);\n", t).unwrap(), "pref(\"a\", 1);\npref(\"b\", \"#123456\");\n");
        assert_eq!(over_white("rgb(0 100 255 / 0.5)").unwrap(), "#80b2ff");
        assert!(colors("pref(\"b\", --color-none);\n", t).is_err());
    }
}
