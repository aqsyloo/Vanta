# Windows PowerShell 7. Keep this identity outside the source tree.
param(
    [Parameter(Mandatory)][string]$Unsigned,
    [Parameter(Mandatory)][string]$OutputApk,
    [Parameter(Mandatory)][string]$ApkSignerJar,
    [string]$Java="java",
    [switch]$Initialize
)
$ErrorActionPreference="Stop"
$folder=Join-Path $env:LOCALAPPDATA 'VantaSigning-Origin'
$store=Join-Path $folder 'vanta.p12'
$secret=Join-Path $folder 'password.dpapi'
if(!(Test-Path -LiteralPath $Unsigned) -or !(Test-Path -LiteralPath $ApkSignerJar)){throw 'Missing APK or signing tools'}
if($Initialize){
    if(Test-Path -LiteralPath $folder){throw 'Signing directory exists. Omit -Initialize to reuse an identity.'}
    $rsa=[Security.Cryptography.RSA]::Create(3072)
    try{
        $csr=[Security.Cryptography.X509Certificates.CertificateRequest]::new(
          'CN=VANTA Origin Android, O=aqsyloo',$rsa,[Security.Cryptography.HashAlgorithmName]::SHA256,[Security.Cryptography.RSASignaturePadding]::Pkcs1)
        $now=[DateTimeOffset]::UtcNow
        $cert=$csr.CreateSelfSigned($now.AddDays(-1),$now.AddYears(30))
        $pw=[Convert]::ToHexString([Security.Cryptography.RandomNumberGenerator]::GetBytes(32))
        $pfx=$cert.Export([Security.Cryptography.X509Certificates.X509ContentType]::Pfx,$pw)
        New-Item -ItemType Directory -Path $folder | Out-Null
        ConvertTo-SecureString -String $pw -AsPlainText -Force | ConvertFrom-SecureString | Set-Content -LiteralPath $secret
        [IO.File]::WriteAllBytes($store,$pfx)
    }finally{
        $rsa.Dispose()
        if($cert){$cert.Dispose()}
        $pw=$null
    }
}
if(!(Test-Path -LiteralPath $secret) -or !(Test-Path -LiteralPath $store)){throw 'Restore your existing key or initialize once on a new project.'}
try{
    $secure=Get-Content -LiteralPath $secret | ConvertTo-SecureString
    $env:VANTA_KS_PASS=[Net.NetworkCredential]::new('',$secure).Password
    & $Java -jar $ApkSignerJar sign --ks $store --ks-type PKCS12 --ks-pass env:VANTA_KS_PASS --v4-signing-enabled false --out $OutputApk $Unsigned
    if($LASTEXITCODE){throw 'Signing failed'}
}finally{
    Remove-Item Env:VANTA_KS_PASS -ErrorAction SilentlyContinue
}
& $Java -jar $ApkSignerJar verify --verbose --print-certs $OutputApk
if($LASTEXITCODE){throw 'Verification failed'}
Get-FileHash -LiteralPath $OutputApk -Algorithm SHA256 | Select-Object -ExpandProperty Hash
