fn main() {
    println!("cargo:rerun-if-changed=vanta.ico");
    println!("cargo:rerun-if-changed=app.rc");
    if cfg!(target_env = "gnu") {
        let out = std::env::var("OUT_DIR").unwrap() + "/vanta.o";
        assert!(std::process::Command::new("windres")
            .args(["app.rc", "-o", &out])
            .status()
            .unwrap()
            .success());
        println!("cargo:rustc-link-arg={out}");
    }
}
