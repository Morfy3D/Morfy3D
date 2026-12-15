# Publica uma atualização do DECKRA Mobile: compila, gera o versao.json e sobe para o ramo "Deckra", pasta "mobile".
# O app confere esse versao.json ao abrir e oferece a atualização sozinho.
#
# Uso (PowerShell, nesta pasta):
#   .\publicar.ps1 -Versao 1.3.0 -Notas "O que mudou"        # o versionCode sobe sozinho (+1)
#   .\publicar.ps1 -Versao 1.3.0 -Notas "..." -SoCompilar     # compila e gera os arquivos, sem enviar ao GitHub
param(
    [Parameter(Mandatory = $true)][string]$Versao,
    [string]$Notas = "",
    [int]$Codigo = 0,
    [switch]$SoCompilar
)
$ErrorActionPreference = "Continue"      # o git escreve progresso no stderr; os erros reais são checados por $LASTEXITCODE
$projeto = $PSScriptRoot
$repo = Split-Path $projeto -Parent
$wt = Join-Path (Split-Path $repo -Parent) "deckra-wt-publicar"       # pasta temporária, sem acento no caminho
$env:JAVA_HOME = "C:\Program Files\Eclipse Adoptium\jdk-17.0.17.10-hotspot"
$env:ANDROID_HOME = "C:\Android\Sdk"
$gradlew = "E:\IA\Claude\Claudio\CarLink\gradlew.bat"                 # o do CarLink move o TEMP para um caminho sem acento

git -C $repo fetch origin Deckra:refs/remotes/origin/Deckra | Out-Null
if ($Codigo -le 0) {
    $atual = git -C $repo show origin/Deckra:mobile/versao.json | ConvertFrom-Json
    $Codigo = [int]$atual.versionCode + 1
}
Write-Host "Versão $Versao (versionCode $Codigo)"

& $gradlew -p $projeto "-Pandroid.overridePathCheck=true" "-PdeckraVersionCode=$Codigo" "-PdeckraVersionName=$Versao" assembleDebug --console=plain
if ($LASTEXITCODE -ne 0) { throw "A compilação falhou." }
$apk = Join-Path $projeto "app\build\outputs\apk\debug\app-debug.apk"
$arqNotas = Join-Path $env:TEMP "deckra_notas.txt"
Set-Content -Path $arqNotas -Value $Notas -Encoding utf8
python (Join-Path $projeto "gerar_manifesto_mobile.py") $apk $Versao $Codigo $arqNotas
if ($LASTEXITCODE -ne 0) { throw "Não consegui gerar o versao.json." }
if ($SoCompilar) { Write-Host "Pronto, sem enviar. Arquivos em publicar_mobile\"; return }

if (Test-Path $wt) { git -C $repo worktree remove --force $wt }
git -C $repo worktree add -f $wt origin/Deckra | Out-Null
try {
    git -C $wt sparse-checkout set --no-cone "/mobile/"
    New-Item -ItemType Directory -Force (Join-Path $wt "mobile") | Out-Null
    Copy-Item (Join-Path $projeto "publicar_mobile\DECKRA-Mobile.apk"), (Join-Path $projeto "publicar_mobile\versao.json") (Join-Path $wt "mobile") -Force
    git -C $wt add mobile
    git -C $wt commit -m "DECKRA Mobile ${Versao}: $Notas"
    git -C $wt push origin HEAD:Deckra
    if ($LASTEXITCODE -ne 0) { throw "O envio ao GitHub falhou." }
    Write-Host "Publicado. O app oferece a atualização na próxima vez que abrir."
}
finally { git -C $repo worktree remove --force $wt }
