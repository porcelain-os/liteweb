//! Mozilla's omni.ja: an uncompressed zip with its directory at the front.
use crate::Res;

pub struct Entry {
    pub name: String,
    pub crc: u32,
    pub data: Vec<u8>,
}

impl Entry {
    pub fn new(name: String, data: Vec<u8>) -> Self {
        Entry { name, crc: crc32(&data), data }
    }
    pub fn set(&mut self, data: Vec<u8>) {
        self.crc = crc32(&data);
        self.data = data;
    }
}

fn u16at(d: &[u8], p: usize) -> Res<usize> {
    Ok(u16::from_le_bytes(d.get(p..p + 2).ok_or("short archive")?.try_into()?) as usize)
}
fn u32at(d: &[u8], p: usize) -> Res<usize> {
    Ok(u32::from_le_bytes(d.get(p..p + 4).ok_or("short archive")?.try_into()?) as usize)
}

pub fn read(d: &[u8]) -> Res<Vec<Entry>> {
    let end = d.len().checked_sub(22).ok_or("short archive")?;
    if d.get(end..end + 4) != Some(b"PK\x05\x06") {
        return Err("no zip end".into());
    }
    let (n, mut p) = (u16at(d, end + 10)?, u32at(d, end + 16)?);
    let mut out = Vec::with_capacity(n);
    for _ in 0..n {
        if d.get(p..p + 4) != Some(b"PK\x01\x02") {
            return Err("bad directory".into());
        }
        if u16at(d, p + 10)? != 0 {
            return Err("compressed entry".into());
        }
        let (crc, size) = (u32at(d, p + 16)? as u32, u32at(d, p + 24)?);
        let (nl, xl, cl, lo) = (u16at(d, p + 28)?, u16at(d, p + 30)?, u16at(d, p + 32)?, u32at(d, p + 42)?);
        let name = String::from_utf8(d.get(p + 46..p + 46 + nl).ok_or("bad name")?.to_vec())?;
        let start = lo + 30 + u16at(d, lo + 26)? + u16at(d, lo + 28)?;
        let data = d.get(start..start + size).ok_or("bad entry")?.to_vec();
        out.push(Entry { name, crc, data });
        p += 46 + nl + xl + cl;
    }
    Ok(out)
}

pub fn crc32(d: &[u8]) -> u32 {
    const T: [u32; 256] = {
        let (mut t, mut i) = ([0; 256], 0);
        while i < 256 {
            let (mut c, mut k) = (i as u32, 0);
            while k < 8 {
                c = (c >> 1) ^ (0xEDB8_8320 & 0u32.wrapping_sub(c & 1));
                k += 1;
            }
            t[i] = c;
            i += 1;
        }
        t
    };
    !d.iter().fold(!0u32, |c, b| (c >> 8) ^ T[((c ^ *b as u32) & 255) as usize])
}

pub fn write(es: &[Entry]) -> Vec<u8> {
    let dir: usize = es.iter().map(|e| 46 + e.name.len()).sum();
    let head = |e: &Entry| {
        let mut h = Vec::new();
        for v in [10u16, 0, 0, 0, 0x21] {
            h.extend(v.to_le_bytes())
        }
        for v in [e.crc, e.data.len() as u32, e.data.len() as u32] {
            h.extend(v.to_le_bytes())
        }
        h.extend((e.name.len() as u16).to_le_bytes());
        h.extend([0, 0]);
        h
    };
    let mut o = vec![0; 4];
    let mut at = 4 + dir + 22;
    for e in es {
        o.extend(b"PK\x01\x02\x14\x00");
        o.extend(head(e));
        o.extend([0; 10]);
        o.extend((at as u32).to_le_bytes());
        o.extend(e.name.as_bytes());
        at += 30 + e.name.len() + e.data.len();
    }
    let mut end = b"PK\x05\x06\0\0\0\0".to_vec();
    for _ in 0..2 {
        end.extend((es.len() as u16).to_le_bytes())
    }
    end.extend((dir as u32).to_le_bytes());
    end.extend(4u32.to_le_bytes());
    end.extend([0, 0]);
    o.extend(&end);
    // How much Firefox reads ahead at the start: Mozilla puts what it needs early first.
    let early = o.len() + es.iter().take(400).map(|e| 30 + e.name.len() + e.data.len()).sum::<usize>();
    o[..4].copy_from_slice(&(early as u32).to_le_bytes());
    for e in es {
        o.extend(b"PK\x03\x04");
        o.extend(head(e));
        o.extend(e.name.as_bytes());
        o.extend(&e.data);
    }
    o.extend(&end);
    o
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn crc() {
        assert_eq!(crc32(b"123456789"), 0xCBF4_3926)
    }
    #[test]
    fn round_trip() {
        let e = [Entry::new("a/b".into(), b"hi".to_vec()), Entry::new("c".into(), vec![])];
        let r = read(&write(&e)).unwrap();
        assert!(r.len() == 2 && r[0].name == "a/b" && r[0].data == b"hi" && r[0].crc == e[0].crc && r[1].data.is_empty());
    }
    #[test]
    fn broken_is_an_error() {
        assert!(read(b"PK").is_err());
        assert!(read(&[0; 40]).is_err())
    }
}
