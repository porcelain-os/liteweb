//! Blocking lists in the form that Firefox's blocker obeys.
//!
//! It is told only the main part of an address (`doubleclick.net`), so a rule for a subdomain (`||g.doubleclick.net^`)
//! never matches: more than a third of all rules. Written as text to look for in the whole address, they work. It also
//! takes a page's `fetch` for something else than `xmlhttprequest`. `Blocking.fit` in app/window/Porcelain.sys.mjs does
//! the same with the lists that are fetched every day; test/check.py compares the two.

/// The rules for addresses, without those for a page's looks, which Firefox doesn't use.
pub fn fit(list: &str) -> String {
    let mut out = String::with_capacity(list.len());
    for (n, l) in list.lines().enumerate() {
        let l = l.trim();
        // Who made it and under which license stays with it.
        if l.starts_with('!') || l.starts_with('[') {
            if n < 24 { push(&mut out, &[l]) }
            continue;
        }
        if l.is_empty() || ["##", "#@#", "#?#", "#$#", "#%#"].iter().any(|c| l.contains(c)) { continue }
        let l = fetches(l);
        let (exception, r) = l.strip_prefix("@@").map_or(("", &l[..]), |r| ("@@", r));
        let Some(r) = r.strip_prefix("||") else { push(&mut out, &[&l]); continue };
        let r = r.strip_prefix("www.").unwrap_or(r);
        let host = &r[..r.find(|c: char| !(c.is_ascii_alphanumeric() || matches!(c, '.' | '-' | '_'))).unwrap_or(r.len())];
        if host.split('.').filter(|p| !p.is_empty()).count() < 3 { push(&mut out, &[&l]); continue }
        push(&mut out, &[exception, "://", r]);
        push(&mut out, &[exception, ".", r]);
    }
    out
}

fn push(out: &mut String, parts: &[&str]) {
    parts.iter().for_each(|p| out.push_str(p));
    out.push('\n');
}

fn fetches(l: &str) -> String {
    let Some(at) = l.rfind('$') else { return l.into() };
    let options: Vec<&str> = l[at + 1..].split(',').collect();
    let add = if options.contains(&"xmlhttprequest") && !options.contains(&"other") { ",other" }
        else if options.contains(&"~xmlhttprequest") && !options.contains(&"~other") { ",~other" }
        else { "" };
    format!("{l}{add}")
}

#[cfg(test)]
mod tests {
    #[test]
    fn fits() {
        let list = "[Adblock Plus 2.0]\n! Title: x\n||a.com^\n||www.a.com^\n||g.a.com^$third-party\n@@||g.a.com/x$xmlhttprequest,domain=b.com\n\n/ad.js\na.com##.ad\n||t.a.com^$~xmlhttprequest\n/x$other,xmlhttprequest\n||www.g.a.com/";
        assert_eq!(super::fit(list), "[Adblock Plus 2.0]\n! Title: x\n||a.com^\n||www.a.com^\n://g.a.com^$third-party\n.g.a.com^$third-party\n@@://g.a.com/x$xmlhttprequest,domain=b.com,other\n@@.g.a.com/x$xmlhttprequest,domain=b.com,other\n/ad.js\n://t.a.com^$~xmlhttprequest,~other\n.t.a.com^$~xmlhttprequest,~other\n/x$other,xmlhttprequest\n://g.a.com/\n.g.a.com/\n");
    }
}
