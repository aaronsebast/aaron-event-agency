# Windows version of hire_team.sh. Run from the repo folder:  powershell -ExecutionPolicy Bypass -File scripts\hire_team.ps1
$team = @(
  @("box-office-analyst","ad-manager-employee"), @("artist-liaison","sales-employee"),
  @("promo-writer","social-media-employee"), @("sponsorship-lead","sales-employee"),
  @("venue-planner","gtm-engineer"), @("crowd-safety-planner","customer-satisfaction-employee"),
  @("budget-controller","ad-manager-employee"), @("event-producer","chief-of-staff"))
foreach ($t in $team) { npx -y ai-employees@latest hire $t[1] --to "employees/$($t[0])" }
Get-ChildItem employees\*\.installed.json -Force | ForEach-Object { $_.FullName }
