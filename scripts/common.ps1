function Invoke-AtlasCommand {
    param([string]$Step, [string]$File, [string[]]$CommandArgs)
    & $File @CommandArgs
    if ($LASTEXITCODE -ne 0) { throw "$Step failed (exit $LASTEXITCODE). Fix the error above and retry." }
}
