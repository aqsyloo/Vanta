// Local, fixed asset routes for the browser shell. No filesystem path lookup.
pub fn asset(path: &str) -> Option<(&'static str, &'static [u8])> {
    let (mime,bytes):(&str,&[u8])=match path {
        "/orbit/0" => ("image/webp",include_bytes!("orbit/terrain.webp")),
        "/orbit/1" => ("image/jpeg",include_bytes!("orbit/2k_neptune.jpg")),
        "/orbit/2" => ("image/jpeg",include_bytes!("orbit/2k_mars.jpg")),
        "/orbit/3" => ("image/jpeg",include_bytes!("orbit/2k_saturn.jpg")),
        "/orbit/4" => ("image/jpeg",include_bytes!("orbit/2k_earth_daymap.jpg")),
        "/orbit/5" => ("image/jpeg",include_bytes!("orbit/2k_mercury.jpg")),
        "/orbit/6" => ("image/jpeg",include_bytes!("orbit/2k_venus_atmosphere.jpg")),
        "/orbit/7" => ("image/jpeg",include_bytes!("orbit/2k_uranus.jpg")),
        "/orbit/8" => ("image/jpeg",include_bytes!("orbit/2k_earth_clouds.jpg")),
        "/orbit/9" => ("image/jpeg",include_bytes!("orbit/2k_earth_nightmap.jpg")),
        "/orbit/10" => ("image/png",include_bytes!("orbit/2k_saturn_ring_alpha.png")),
        "/orbit/11" => ("image/webp",include_bytes!("orbit/thumb1.webp")),
        "/orbit/12" => ("image/webp",include_bytes!("orbit/thumb2.webp")),
        "/orbit/13" => ("image/webp",include_bytes!("orbit/thumb3.webp")),
        "/orbit/14" => ("image/webp",include_bytes!("orbit/thumb4.webp")),
        "/orbit/15" => ("image/webp",include_bytes!("orbit/thumb5.webp")),
        "/orbit/16" => ("image/webp",include_bytes!("orbit/thumb6.webp")),
        "/orbit/17" => ("image/webp",include_bytes!("orbit/thumb7.webp")),
        "/orbit/18" => ("image/png",include_bytes!("../docs/jupiter.png")),
        _=>return None,
    };
    Some((mime,bytes))
}
