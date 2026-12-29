param([switch]$Preview)
$ErrorActionPreference="Stop"
Set-Location $PSScriptRoot
# Always package the stable channel, even in a shell used for a preview build.
$previousPreview=$env:VANTA_PREVIEW
try {
    Remove-Item Env:VANTA_PREVIEW -ErrorAction SilentlyContinue
    node bundle.mjs
    if($LASTEXITCODE){throw 'UI build failed'}
    cargo build --locked --release
    if($LASTEXITCODE){throw 'Origin build failed'}
} finally { $env:VANTA_PREVIEW=$previousPreview }
$target = if ($env:CARGO_TARGET_DIR) { $env:CARGO_TARGET_DIR } else { 'target' }
$bin=Join-Path $target 'release'
$loader=Get-ChildItem (Join-Path $bin 'build/webview2-com-sys-*/out/x64/WebView2Loader.dll') | Select-Object -First 1
if($loader) { Copy-Item $loader.FullName (Join-Path $bin 'WebView2Loader.dll') -Force }
if (!(Test-Path "$bin/WebView2Loader.dll")) { throw 'WebView2 loader missing' }
$compiler=Join-Path $env:SystemRoot 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
$manifest = Get-Content Cargo.toml -Raw
if ($manifest -notmatch '(?m)^version\s*=\s*"([0-9.]+(?:-(?:beta|rc)\.\d+)?)"') { throw 'Unknown package version' }
$version = $Matches[1]
if (!(Get-Content Setup.cs -Raw).Contains('AssemblyInformationalVersion("' + $version + '")')) {
    throw 'Installer version does not match Cargo.toml'
}
if (!(Get-Content THIRD-PARTY-NOTICES.txt -First 1).StartsWith("VANTA " + $version.Split('-')[0] + " |")) {
    throw 'Review the dependency inventory and update its header before packaging'
}
$folder = if ($Preview) { Join-Path $PSScriptRoot 'qa-origin-stable' } else { Join-Path $PSScriptRoot '../VANTA-Origin-Final/Release' }
$prefix = 'Vanta'
$null = New-Item -ItemType Directory -Force -Path $folder
$installer = Join-Path $folder "$prefix-Setup-x64.exe"
$archive = Join-Path $folder "$prefix-Windows-x64.zip"
& $compiler /nologo /target:winexe /reference:Microsoft.VisualBasic.dll /platform:x64 /win32icon:vanta.ico /resource:vanta.ico,vanta.ico /resource:THIRD-PARTY-NOTICES.txt,THIRD-PARTY-NOTICES.txt /resource:PRIVACY.md,PRIVACY.md "/out:$installer" "/resource:$bin/vanta.exe,vanta.exe" "/resource:$bin/WebView2Loader.dll,WebView2Loader.dll" Setup.cs SetupSkin.cs
if($LASTEXITCODE){throw 'Setup build failed'}
Compress-Archive -Path "$bin/vanta.exe","$bin/WebView2Loader.dll",PRIVACY.md,THIRD-PARTY-NOTICES.txt -DestinationPath $archive -Force
$sumName = "SHA256SUMS-Windows.txt"
& {
    $payload = [Reflection.Assembly]::Load([IO.File]::ReadAllBytes($installer))
    $zip = [IO.Compression.ZipFile]::OpenRead($archive)
    try {
        foreach ($file in "$bin/vanta.exe","$bin/WebView2Loader.dll",'PRIVACY.md','THIRD-PARTY-NOTICES.txt') {
            $name = Split-Path $file -Leaf
            $expected = (Get-FileHash $file -Algorithm SHA256).Hash
            $resource = $payload.GetManifestResourceStream($name)
            $entry = $zip.GetEntry($name).Open()
            try {
                foreach ($stream in $resource,$entry) {
                    if ((Get-FileHash -InputStream $stream -Algorithm SHA256).Hash -ne $expected) { throw "Payload mismatch in $name" }
                }
            } finally { $resource.Dispose(); $entry.Dispose() }
        }
    } finally { $zip.Dispose() }
    Get-FileHash $installer,$archive -Algorithm SHA256 | ForEach-Object {
        "$($_.Hash)  $(Split-Path $_.Path -Leaf)"
    } | Set-Content -Encoding ascii (Join-Path $folder $sumName)
}
