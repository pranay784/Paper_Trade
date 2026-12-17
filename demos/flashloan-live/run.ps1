param(
  [string]$RpcUrl = $env:MAINNET_RPC_URL
)

$ErrorActionPreference = "Stop"
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$foundry = "C:\Users\prana\AppData\Local\Temp\opencode\foundry"
$forge = Join-Path $foundry "forge.exe"
$anvil = Join-Path $foundry "anvil.exe"
$cast  = Join-Path $foundry "cast.exe"

function Need($cmd, $name) {
  if (-not (Test-Path $cmd)) { throw "$name not found at $cmd. Install Foundry or let the agent download it." }
}
Need $forge "forge"
Need $anvil "anvil"
Need $cast  "cast"

# Pull RPC from repo .env if not supplied
if (-not $RpcUrl) {
  $envFile = Join-Path (Resolve-Path "$here\..\..") ".env"
  if (Test-Path $envFile) {
    $line = Get-Content $envFile | Where-Object { $_ -match '^\s*MAINNET_RPC_URL\s*=' } | Select-Object -First 1
    if ($line) { $RpcUrl = ($line -split '=',2)[1].Trim().Trim('"').Trim("'") }
  }
}
if (-not $RpcUrl) {
  Write-Host "No MAINNET_RPC_URL. Set it in .env or pass as: ./run.ps1 <rpc-url>" -ForegroundColor Yellow
  Write-Host "Example: ./run.ps1 https://eth-mainnet.g.alchemy.com/v2/YOUR_KEY" -ForegroundColor DarkGray
  exit 1
}

$rpcLocal = "http://127.0.0.1:8545"
$log = Join-Path $env:TEMP "opencode\anvil-flashloan.log"
New-Item -ItemType Directory -Force -Path (Split-Path $log) | Out-Null

# --- start anvil fork ------------------------------------------------------
$anvilProc = $null
try {
  $existing = Get-NetTCPConnection -LocalPort 8545 -State Listen -ErrorAction SilentlyContinue
  if ($existing) {
    Write-Host "Port 8545 already in use; assuming an Anvil fork is running." -ForegroundColor Yellow
  } else {
    Write-Host "Starting Anvil fork..." -ForegroundColor Cyan
    $anvilProc = Start-Process -FilePath $anvil -ArgumentList @("--fork-url", $RpcUrl, "--port", "8545", "--silent") `
      -PassThru -RedirectStandardOutput $log -RedirectStandardError ($log + ".err")
    Start-Sleep -Seconds 3
  }

  # wait for RPC
  $ok = $false
  for ($i=0; $i -lt 20; $i++) {
    try {
      $body = '{"jsonrpc":"2.0","method":"eth_chainId","params":[],"id":1}'
      $r = Invoke-RestMethod -Uri $rpcLocal -Method Post -ContentType "application/json" -Body $body -TimeoutSec 5
      if ($r.result) { $ok = $true; break }
    } catch { Start-Sleep -Milliseconds 800 }
  }
  if (-not $ok) { throw "Anvil RPC did not come up on $rpcLocal. Check $log" }
  $chainId = (& $cast rpc eth_chainId --rpc-url $rpcLocal).Trim()
  $block   = (& $cast block-number --rpc-url $rpcLocal).Trim()
  Write-Host "Fork ready. chainId=$chainId block=$block" -ForegroundColor Green

  # --- FORCE_DEMO: skew a pool to create a deterministic arbitrage -----------
  # This is for demonstration on the fork only. It makes one venue cheap by
  # swapping a large amount of USDC->WETH on Uniswap V2 directly via anvil
  # impersonation, so the Sushi route becomes profitable.
  if ($env:FORCE_DEMO -eq "1") {
    Write-Host "FORCE_DEMO=1: creating an artificial price gap on the fork..." -ForegroundColor Yellow
    $USDC = "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48"
    $WETH = "0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2"
    $UNI  = "0x7a250d5630B4cF539739dF2C5dAcb4c659F2488D"
    $WHALE = "0x37305B1cD40574E4C5Ce33f8e8306Be057fD7341" # USDC treasury/large holder (fork only)

    # impersonate whale + fund with gas
    & $cast rpc anvil_impersonateAccount $WHALE --rpc-url $rpcLocal | Out-Null
    & $cast rpc anvil_setBalance $WHALE 0x56BC75E2D63100000 --rpc-url $rpcLocal | Out-Null  # 100 ETH

    # approve router
    $approveCalldata = (& $cast calldata "approve(address,uint256)" $UNI ([uint64]::MaxValue.ToString() + "000000000000000000")).Trim()
    & $cast send $USDC $approveCalldata --from $WHALE --unlocked --rpc-url $rpcLocal --gas-limit 100000 | Out-Null

    # dump 5,000,000 USDC into UniV2 USDC/WETH to push WETH price up on Uni
    $amountIn = "5000000000000" # 5,000,000 USDC (6 decimals)
    $path = "[$USDC,$WETH]"
    $deadline = [int][double]::Parse((Get-Date -UFormat %s)) + 3600
    $swapCalldata = (& $cast calldata "swapExactTokensForTokens(uint256,uint256,address[],address,uint256)" $amountIn 0 $path $WHALE $deadline).Trim()
    & $cast send $UNI $swapCalldata --from $WHALE --unlocked --rpc-url $rpcLocal --gas-limit 400000 | Out-Null
    & $cast rpc anvil_stopImpersonatingAccount $WHALE --rpc-url $rpcLocal | Out-Null
    Write-Host "Price gap injected on fork (Uni WETH made expensive)." -ForegroundColor Yellow
  }

  # --- quote routes (read-only, real reserves) ------------------------------
  Write-Host "`nQuoting USDC->WETH->USDC on Uniswap V2 vs SushiSwap V2..." -ForegroundColor Cyan
  $USDC="0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48"; $WETH="0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2"
  $UNI="0x7a250d5630B4cF539739dF2C5dAcb4c659F2488D"; $SUSHI="0xd9e1cE17f2641f24aE83637ab66a2cca9C378B9F"
  $amountIn = "1000000000000" # 1,000,000 USDC

  function Quote([string]$buy,[string]$sell) {
    $buyOut  = (& $cast call $buy  "getAmountsOut(uint256,address[])(uint256[])" $amountIn "[$USDC,$WETH]" --rpc-url $rpcLocal).Trim()
    # parse last number (weth out)
    $wethOut = ([regex]::Matches($buyOut, '\d+'))[-1].Value
    $sellOut = (& $cast call $sell "getAmountsOut(uint256,address[])(uint256[])" $wethOut "[$WETH,$USDC]" --rpc-url $rpcLocal).Trim()
    $usdcOut = ([regex]::Matches($sellOut, '\d+'))[-1].Value
    return [pscustomobject]@{ wethOut=$wethOut; usdcOut=$usdcOut }
  }

  $q1 = Quote $UNI $SUSHI
  $q2 = Quote $SUSHI $UNI
  $premium = [decimal]500000  # 0.05% of 1,000,000 USDC in 6-decimal units (default Aave premium)
  $owed = 1000000000000 + $premium
  function Pnl([string]$usdcOut) { return ([decimal]$usdcOut - $owed) / 1000000 }
  Write-Host ("  Uni->Sushi:  out={0} USDC  gross pnl={1:N2} USDC (before gas)" -f (([decimal]$q1.usdcOut/1000000).ToString("N2")), (Pnl $q1.usdcOut))
  Write-Host ("  Sushi->Uni:  out={0} USDC  gross pnl={1:N2} USDC (before gas)" -f (([decimal]$q2.usdcOut/1000000).ToString("N2")), (Pnl $q2.usdcOut))

  # --- compile & broadcast --------------------------------------------------
  Write-Host "`nCompiling..." -ForegroundColor Cyan
  Push-Location $here
  try {
    & $forge build 2>&1 | ForEach-Object { $_ }
    if ($LASTEXITCODE -ne 0) { throw "forge build failed" }

    Write-Host "`nExecuting REAL flash loan tx on the fork (Aave V3 flashLoanSimple)..." -ForegroundColor Cyan
    # default anvil key (local fork only)
    $pk = $env:DEPLOYER_PK
    if (-not $pk) { $pk = "0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80" }

    & $forge script script/LiveFlashArb.s.sol:LiveFlashArbScript `
      --rpc-url $rpcLocal --broadcast --private-key $pk -vvv 2>&1 | ForEach-Object { $_ }
    $exit = $LASTEXITCODE
  } finally {
    Pop-Location
  }

  if ($exit -eq 0) {
    Write-Host "`nSUCCESS: flash loan executed and repaid atomically on the fork." -ForegroundColor Green
  } else {
    Write-Host "`nREVERTED (expected when no real edge exists). The atomic revert means Aave was repaid / no funds moved." -ForegroundColor Yellow
    Write-Host "Re-run with FORCE_DEMO=1 to inject a fork-only price gap and see a successful execution." -ForegroundColor DarkGray
  }
  exit $exit

} finally {
  if ($anvilProc -and -not $anvilProc.HasExited) {
    Write-Host "`nStopping Anvil..." -ForegroundColor DarkGray
    Stop-Process -Id $anvilProc.Id -Force -ErrorAction SilentlyContinue
  }
}
