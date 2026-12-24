param([switch]$Preview)
$ErrorActionPreference="Stop"
Set-Location $PSScriptRoot
$loader=Get-ChildItem target/release/build/webview2-com-sys*/**/out/x64/WebView2Loader.dll|Select-Object -First 1
if($loader -and (!(Test-Path target/release/WebView2Loader.dll) -or (Get-FileHash $loader.FullName).Hash -ne (Get-FileHash target/release/WebView2Loader.dll).Hash)){Copy-Item $loader.FullName target/release/WebView2Loader.dll -Force}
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
$beta = $version.Contains('-')
$folder = if ($Preview) { Join-Path $PSScriptRoot ("qa-pulse-"+$version) } elseif ($beta) { Join-Path $PSScriptRoot ('qa-velocity-'+$version.Split('-')[1].Split('.')[0]) } else { $PSScriptRoot }
$prefix = if ($beta) { "Vanta-Velocity-$version" } else { 'Vanta' }
$null = New-Item -ItemType Directory -Force -Path $folder
$installer = Join-Path $folder "$prefix-Setup-x64.exe"
$archive = Join-Path $folder "$prefix-Windows-x64.zip"
& $compiler /nologo /target:winexe /reference:Microsoft.VisualBasic.dll /platform:x64 /win32icon:vanta.ico /resource:vanta.ico,vanta.ico /resource:THIRD-PARTY-NOTICES.txt,THIRD-PARTY-NOTICES.txt /resource:PRIVACY.md,PRIVACY.md "/out:$installer" /resource:target/release/vanta.exe,vanta.exe /resource:target/release/WebView2Loader.dll,WebView2Loader.dll Setup.cs SetupSkin.cs
if($LASTEXITCODE){throw 'Setup build failed'}
Compress-Archive -Path target/release/vanta.exe,target/release/WebView2Loader.dll,PRIVACY.md,THIRD-PARTY-NOTICES.txt -DestinationPath $archive -Force
$sumName = if ($beta) { "SHA256SUMS-$version.txt" } else { "SHA256SUMS.txt" }
& {
    $payload = [Reflection.Assembly]::Load([IO.File]::ReadAllBytes($installer))
    $zip = [IO.Compression.ZipFile]::OpenRead($archive)
    try {
        foreach ($file in 'target/release/vanta.exe','target/release/WebView2Loader.dll','PRIVACY.md','THIRD-PARTY-NOTICES.txt') {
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
