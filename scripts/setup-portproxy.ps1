# scripts/setup-portproxy.ps1
# Run as Administrator on Windows.
# Forwards Tailscale port 47821 → WSL MCP server.
# Re-run after WSL restarts (WSL IP changes on each boot).

$port = 47821
$wslIp = (wsl hostname -I).Trim().Split(' ')[0]

if (-not $wslIp) {
    Write-Error "Could not determine WSL IP. Is WSL running?"
    exit 1
}

Write-Host "WSL IP: $wslIp"

# Remove any existing rule for this port
netsh interface portproxy delete v4tov4 listenport=$port listenaddress=0.0.0.0 2>$null

# Add portproxy rule
netsh interface portproxy add v4tov4 `
    listenport=$port `
    listenaddress=0.0.0.0 `
    connectport=$port `
    connectaddress=$wslIp

Write-Host "Portproxy rule added: 0.0.0.0:$port -> ${wslIp}:$port"

# Remove existing firewall rule if present
Remove-NetFirewallRule -DisplayName "MCP Tailscale $port" -ErrorAction SilentlyContinue

# Add firewall rule scoped to Tailscale interface
New-NetFirewallRule `
    -DisplayName "MCP Tailscale $port" `
    -Direction Inbound `
    -Protocol TCP `
    -LocalPort $port `
    -InterfaceAlias "Tailscale" `
    -Action Allow | Out-Null

Write-Host "Firewall rule added for Tailscale interface on port $port"
Write-Host "Done. MCP server will be reachable at <tailscale-ip>:$port after services start."
