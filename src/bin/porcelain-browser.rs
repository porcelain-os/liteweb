//! Opens the browser. If one already waits in the background (or has a window), a short message on
//! the desktop's bus is enough, which saves the 120 ms its own program needs for the same thing.
//! Otherwise that program is started.
use std::{env, fs, io::{Error, Read, Write}, os::unix::{ffi::{OsStrExt, OsStringExt}, fs::MetadataExt, net::UnixStream, process::CommandExt}, process::Command, time::Duration};

const BUS: (&str, &str, &str) = ("org.freedesktop.DBus", "/org/freedesktop/DBus", "org.freedesktop.DBus");
const HOME: &str = "/usr/lib64/porcelain-browser";
const CALLED: &str = include_str!("../../brand/name").trim_ascii();
/// The start of its address on the bus, which Firefox makes from the name in brand/application.ini.
fn name() -> String { "org.mozilla.browser".into() }

fn main() {
    let args: Vec<Vec<u8>> = env::args_os().skip(1).map(|a| a.into_vec()).collect();
    let quiet = args.iter().any(|a| a == b"--silent");
    if args == [b"--quit"] {
        return quit(&args);
    }
    // Anything unusual (another profile, a test) goes to the program itself.
    let usual = quiet || args.iter().all(|a| !a.starts_with(b"-") || [&b"--new-window"[..], b"--new-tab", b"--private-window"].contains(&a.as_slice()));
    if usual && tell(&args, quiet).unwrap_or(false) {
        return;
    }
    // Where Files puts the video decoder that people can download, and what it misses in the system.
    let data = env::var_os("XDG_DATA_HOME").map(|d| d.into_vec()).filter(|d| d.starts_with(b"/")).unwrap_or_else(|| [env::var_os("HOME").unwrap_or_default().into_vec(), b"/.local/share".to_vec()].concat());
    let decoder = std::ffi::OsString::from_vec([&data[..], b"/porcelain/video-decoder:", HOME.as_bytes(), b"/nothing"].concat());
    let e = Command::new(format!("{HOME}/{}", CALLED.to_lowercase())).env("LD_LIBRARY_PATH", decoder).arg("--app").arg(format!("{HOME}/browser/application.ini")).args(env::args_os().skip(1)).exec();
    eprintln!("{CALLED}: {e}");
    std::process::exit(1)
}

/// Asks the browser to end and waits for it: the system calls this before it shuts down.
fn quit(args: &[Vec<u8>]) {
    if !tell(args, false).unwrap_or(false) { return }
    // After it restarted itself the system no longer knows which program it is, but its name is still on the bus.
    let main = env::var("MAINPID").ok().map(|p| format!("/proc/{p}")).filter(|p| fs::exists(p).unwrap_or(false));
    for _ in 0..80 {
        std::thread::sleep(Duration::from_millis(50));
        let there = match &main { Some(p) => fs::exists(p).unwrap_or(false), None => tell(&[], true).unwrap_or(false) };
        if !there { return }
    }
}

/// True if a browser runs and has been told.
fn tell(args: &[Vec<u8>], quiet: bool) -> Result<bool, Error> {
    let at = env::var("DBUS_SESSION_BUS_ADDRESS").ok().and_then(|a| Some(a.split(';').next()?.strip_prefix("unix:path=")?.split(',').next()?.to_string()));
    let at = match at { Some(a) => a, None => format!("{}/bus", env::var("XDG_RUNTIME_DIR").map_err(Error::other)?) };
    let mut s = UnixStream::connect(at)?;
    s.set_read_timeout(Some(Duration::from_secs(2)))?;
    let uid: String = fs::metadata("/proc/self")?.uid().to_string().bytes().map(|b| format!("{b:02x}")).collect();
    let mut hello = format!("\0AUTH EXTERNAL {uid}\r\nBEGIN\r\n").into_bytes();
    hello.extend(call(1, BUS, "Hello", None));
    hello.extend(call(2, BUS, "ListNames", None));
    s.write_all(&hello)?;
    let mut c = [0];
    while c != *b"\n" { s.read_exact(&mut c)? }
    let names = answer(&mut s, 2)?;
    let Some(name) = find(&names) else { return Ok(false) };
    if quiet { return Ok(true) }
    let dir = env::current_dir().unwrap_or_else(|_| "/".into());
    let token = env::var_os("XDG_ACTIVATION_TOKEN").or_else(|| env::var_os("DESKTOP_STARTUP_ID"));
    let line = command_line(args, dir.as_os_str().as_bytes(), token.as_ref().map(|t| t.as_bytes()));
    let mut m = call(3, (&name, &format!("/{}/Remote", self::name().replace('.', "/")), &self::name()), "OpenURL", Some(&line));
    // The bus answers in order: once it answers this, it has passed on the message before.
    m.extend(call(4, BUS, "GetId", None));
    s.write_all(&m)?;
    answer(&mut s, 4)?;
    Ok(true)
}

fn find(names: &[u8]) -> Option<String> {
    let n = name();
    let at = names.windows(n.len() + 1).position(|w| w.starts_with(n.as_bytes()) && matches!(w[n.len()], b'.' | 0))?;
    let end = names[at..].iter().position(|b| *b == 0)?;
    String::from_utf8(names[at..at + end].to_vec()).ok()
}

/// How the browser wants a command line: the count, where each argument starts, the folder, the arguments.
fn command_line(args: &[Vec<u8>], dir: &[u8], token: Option<&[u8]>) -> Vec<u8> {
    let mut first = b"porcelain-browser".to_vec();
    if let Some(t) = token { first.extend(b" STARTUP_TOKEN="); first.extend(t) }
    let all: Vec<&[u8]> = std::iter::once(&first[..]).chain(args.iter().map(|a| &a[..])).collect();
    let mut at = 4 + 4 * all.len() + dir.len() + 1;
    let mut out = (all.len() as i32).to_le_bytes().to_vec();
    for a in &all { out.extend((at as i32).to_le_bytes()); at += a.len() + 1 }
    for a in std::iter::once(dir).chain(all) { out.extend(a); out.push(0) }
    out
}

/// One message of the bus. `bytes` is its only argument, if it has one.
fn call(serial: u32, to: (&str, &str, &str), method: &str, bytes: Option<&[u8]>) -> Vec<u8> {
    let body = bytes.map(|b| [&(b.len() as u32).to_le_bytes()[..], b].concat()).unwrap_or_default();
    let mut f: Vec<u8> = vec![];
    for (code, kind, v) in [(1, b'o', to.1), (2, b's', to.2), (3, b's', method), (6, b's', to.0)] {
        while f.len() % 8 != 0 { f.push(0) }
        f.extend([code, 1, kind, 0]); f.extend((v.len() as u32).to_le_bytes()); f.extend(v.bytes()); f.push(0)
    }
    if bytes.is_some() { while f.len() % 8 != 0 { f.push(0) } f.extend([8, 1, b'g', 0, 2, b'a', b'y', 0]) }
    // 1: a call. The flag 1 says that nobody waits for the browser's answer.
    let mut m = vec![b'l', 1, (to.0 != BUS.0) as u8, 1];
    for n in [body.len() as u32, serial, f.len() as u32] { m.extend(n.to_le_bytes()) }
    m.extend(f);
    while m.len() % 8 != 0 { m.push(0) }
    m.extend(body);
    m
}

/// Reads until the answer to `serial` is there and gives what it says.
fn answer(s: &mut UnixStream, serial: u32) -> Result<Vec<u8>, Error> {
    loop {
        let mut h = [0; 16];
        s.read_exact(&mut h)?;
        let n = |i: usize| u32::from_le_bytes(h[i..i + 4].try_into().unwrap()) as usize;
        let (body, fields) = (n(4), n(12).next_multiple_of(8));
        if h[0] != b'l' || body.max(fields) > 1 << 24 { return Err(Error::other("not understood")) }
        let mut rest = vec![0; fields + body];
        s.read_exact(&mut rest)?;
        // Field 5 is the number of the call that is answered.
        let mine = rest[..fields].chunks(8).any(|c| c == [&[5, 1, b'u', 0][..], &serial.to_le_bytes()].concat());
        if mine { return if h[1] == 2 { Ok(rest.split_off(fields)) } else { Err(Error::other("refused")) } }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_command_line() {
        let l = command_line(&[b"http://a".to_vec()], b"/h", None);
        assert_eq!(&l[..12], [2, 0, 0, 0, 15, 0, 0, 0, 33, 0, 0, 0]);
        assert_eq!(&l[12..], b"/h\0porcelain-browser\0http://a\0");
        assert!(l[33..].starts_with(b"http://a"));
        assert!(command_line(&[], b"/", Some(b"t1")).ends_with(b"porcelain-browser STARTUP_TOKEN=t1\0"));
    }

    #[test]
    fn messages_are_padded() {
        let m = call(3, ("a.b", "/a", "a.b"), "OpenURL", Some(b"xyz"));
        assert!(m.len() % 8 == 7 && m.ends_with(b"\x03\0\0\0xyz") && m[2] == 1);
        assert_eq!(call(1, BUS, "Hello", None).len() % 8, 0);
    }

    #[test]
    fn finds_the_browser() {
        let ours = format!("{}.ZGVm", name());
        assert_eq!(find(format!("\x05\0\0\0:1.23\0\x20\0\0\0{ours}\0").as_bytes()).as_deref(), Some(ours.as_str()));
        assert!(find(b"org.mozilla.firefox.ZGVm\0").is_none());
    }
}
