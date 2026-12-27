//! The design kit writes an icon as a few short shapes (look/icons.js). Firefox wants SVG files.
use crate::Res;

pub fn all(js: &str) -> Res<Vec<(String, String)>> {
    let body = js.split_once("const ICONS = {").ok_or("no ICONS")?.1;
    let mut out = vec![];
    for l in body.lines().map(str::trim) {
        if l.starts_with("};") {
            break;
        }
        let Some((name, shapes)) = l.split_once(": [") else { continue };
        let inside: String = shapes.split('"').skip(1).step_by(2).map(shape).collect::<Res<_>>()?;
        out.push((name.trim_matches('"').to_string(), inside));
    }
    if out.len() < 50 { Err("too few icons".into()) } else { Ok(out) }
}

/// A path, or L line / P points / G closed points / C circle / D dot / E ellipse / R rounded box.
fn shape(s: &str) -> Res<String> {
    let v: Vec<&str> = s.split_whitespace().collect();
    let need = |n: usize| if v.len() == n + 1 { Ok(()) } else { Err(format!("bad shape: {s}")) };
    Ok(match v[0] {
        "L" => { need(4)?; format!(r#"<path d="M{} {}L{} {}"/>"#, v[1], v[2], v[3], v[4]) }
        "P" => format!(r#"<polyline points="{}"/>"#, v[1..].join(" ")),
        "G" => format!(r#"<polygon points="{}"/>"#, v[1..].join(" ")),
        "C" => { need(3)?; format!(r#"<circle cx="{}" cy="{}" r="{}"/>"#, v[1], v[2], v[3]) }
        "D" => { need(3)?; format!(r#"<circle cx="{}" cy="{}" r="{}" fill="context-fill" stroke="none"/>"#, v[1], v[2], v[3]) }
        "E" => { need(4)?; format!(r#"<ellipse cx="{}" cy="{}" rx="{}" ry="{}"/>"#, v[1], v[2], v[3], v[4]) }
        "R" => { need(5)?; format!(r#"<rect x="{}" y="{}" width="{}" height="{}" rx="{}"/>"#, v[1], v[2], v[3], v[4], v[5]) }
        "F" => { need(4)?; format!(r#"<rect x="{}" y="{}" width="{}" height="{}" fill="context-fill" stroke="none"/>"#, v[1], v[2], v[3], v[4]) }
        _ => format!(r#"<path d="{s}"/>"#),
    })
}

/// Drawn at 1px when `size` pixels large, in the color of the place it is used in.
pub fn svg(inside: &str, size: u32) -> String {
    format!(
        r#"<svg xmlns="http://www.w3.org/2000/svg" width="{size}" height="{size}" viewBox="0 0 24 24" fill="none" stroke="context-fill" stroke-opacity="context-fill-opacity" stroke-width="{}" stroke-linecap="round" stroke-linejoin="round">{inside}</svg>"#,
        24.0 / size as f32
    )
}

#[cfg(test)]
mod tests {
    #[test]
    fn shapes() {
        assert_eq!(super::shape("L 1 2 3 4").unwrap(), r#"<path d="M1 2L3 4"/>"#);
        assert!(super::shape("C 1 2").is_err());
        assert_eq!(super::shape("M1 2h3").unwrap(), r#"<path d="M1 2h3"/>"#);
    }
}
