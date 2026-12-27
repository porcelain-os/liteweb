//! Small changes to Mozilla's text files. Each says exactly what it replaces, and that must be there
//! exactly once (`<any>` stands for anything inside one pair of quotes): a Firefox that no longer fits stops the build instead of shipping a broken browser.
use crate::Res;

pub struct Edit {
    pub jar: String,
    pub file: String,
    pub old: String,
    pub new: String,
}

/// `@ browser|toolkit <file>`, then `<<<`, the old text, `===`, the new text, `>>>`.
pub fn parse(s: &str) -> Res<Vec<Edit>> {
    let (mut out, mut at, mut part, mut old, mut new) = (vec![], None, 0, vec![], vec![]);
    for l in s.lines() {
        match (part, l) {
            (0, "<<<") => part = 1,
            (1, "===") => part = 2,
            (2, ">>>") => {
                let (jar, file): (String, String) = Clone::clone(at.as_ref().ok_or("change without a file")?);
                out.push(Edit { jar, file, old: old.join("\n"), new: new.join("\n") });
                (part, old, new) = (0, vec![], vec![]);
            }
            (1, l) => old.push(l),
            (2, l) => new.push(l),
            (_, l) if l.trim().is_empty() || l.starts_with('#') => {}
            (_, l) => {
                let mut w = l.strip_prefix("@ ").ok_or_else(|| format!("bad line: {l}"))?.split(' ');
                at = Some((w.next().ok_or("no archive")?.into(), w.next().ok_or("no file")?.into()));
            }
        }
    }
    if part == 0 { Ok(out) } else { Err("a change isn't closed".into()) }
}

/// Where `old`, split at `<any>`, starts and ends, if it is right at the start of `text`.
fn fits(text: &str, old: &[&str]) -> Option<usize> {
    let mut end = old[0].len();
    text.starts_with(old[0]).then_some(())?;
    for part in &old[1..] {
        end += text[end..].find(['"', '\n'])?;
        text[end..].starts_with(part).then_some(())?;
        end += part.len();
    }
    Some(end)
}

pub fn apply(text: &str, e: &Edit) -> Res<String> {
    let old: Vec<&str> = e.old.split("<any>").collect();
    let found: Vec<_> =
        text.match_indices(old[0]).filter_map(|(at, _)| Some((at, at + fits(&text[at..], &old)?))).collect();
    match found[..] {
        [(from, to)] => Ok([&text[..from], &e.new, &text[to..]].concat()),
        _ => Err(format!("{}: found {} times, not once:\n{}", e.file, found.len(), e.old).into()),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    const E: &str = "# note\n@ browser a.js\n<<<\nx = 1;\n===\nx = 2;\n>>>\n";
    #[test]
    fn changes_once() {
        let e = &parse(E).unwrap()[0];
        assert_eq!(apply("a\nx = 1;\nb", e).unwrap(), "a\nx = 2;\nb");
        assert!(apply("nothing", e).is_err());
        assert!(apply("x = 1; x = 1;", e).is_err());
    }
    #[test]
    fn any_value() {
        let e = &parse("@ browser a.js\n<<<\n KEY: \"<any>\",\n===\n KEY: \"\",\n>>>\n").unwrap()[0];
        assert_eq!(apply("{\n KEY: \"a-1_B\",\n B: \"\",\n}", e).unwrap(), "{\n KEY: \"\",\n B: \"\",\n}");
        assert!(apply(" OTHER: \"a\",", e).is_err());
        assert!(apply(" KEY: other,\n B: \"b\",", e).is_err());
        assert!(apply(" KEY: \"a\",\n KEY: \"b\",", e).is_err());
    }
    #[test]
    fn unclosed() {
        assert!(parse("@ browser a\n<<<\nx").is_err())
    }
    /// Neither Mozilla's Google keys nor ours belong into this repository.
    #[test]
    fn no_keys() {
        let key = |s: &[u8]| {
            s.windows(39).any(|w| {
                w.starts_with(b"AIza") && w[4..].iter().all(|c| c.is_ascii_alphanumeric() || b"_-".contains(c))
            })
        };
        assert!(key(format!("x AI{}{} x", "za", "0".repeat(35)).as_bytes()));
        let mut git = std::process::Command::new("git");
        let files = git.args(["ls-files", "-z"]).current_dir(env!("CARGO_MANIFEST_DIR")).output().unwrap().stdout;
        let files: Vec<_> = files.split(|c| *c == 0).filter(|f| !f.is_empty()).collect();
        assert!(files.len() > 50);
        for f in files {
            let f = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join(std::str::from_utf8(f).unwrap());
            assert!(!std::fs::read(&f).is_ok_and(|s| key(&s)), "a Google key is in {}", f.display());
        }
    }
}
