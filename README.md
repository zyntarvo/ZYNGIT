<p align="center"><img src="icons/icon.png" width="76" height="76" alt=""></p>

<h1 align="center">ZYNGIT</h1>

<p align="center"><strong>Manage GitHub without the tab overload.</strong></p>
<p align="center">Track every repository, answer issues and get alerts on Windows and Telegram.</p>

<p align="center">
  <a href="https://github.com/zyntarvo/ZYNGIT/releases/download/v0.5.2/ZYNGIT-0.5.2-Windows-x64.zip"><img src="docs/design/download.png" width="310" alt="Download ZYNGIT for Windows x64"></a>
</p>

<p align="center"><strong>v0.5.2</strong> &nbsp; · &nbsp; Portable ZIP &nbsp; · &nbsp; English by default &nbsp; · &nbsp; <a href="LICENSE">MIT</a></p>
<p align="center"><a href="#quick-start">Quick start</a> &nbsp; · &nbsp; <a href="#inside-zyngit">Screenshots</a> &nbsp; · &nbsp; <a href="docs/guide.md">Guide &amp; privacy</a> &nbsp; · &nbsp; <a href="https://github.com/zyntarvo/ZYNGIT/releases/tag/v0.5.2">Release notes</a></p>

[![ZYNGIT dashboard with repository cards, download totals and an activity feed](docs/design/hero.png)](#inside-zyngit)

## Quick start

1. [Download the Windows x64 ZIP](https://github.com/zyntarvo/ZYNGIT/releases/download/v0.5.2/ZYNGIT-0.5.2-Windows-x64.zip). [Verify the checksum](docs/guide.md#verify-the-download), extract the whole folder and run **ZYNGIT.exe**. Keep **ZYNGIT-Monitor.exe** and **WebView2Loader.dll** beside it. The build is unsigned and uses Microsoft Edge WebView2.
2. Create a [fine-grained GitHub token](https://github.com/settings/personal-access-tokens/new) for the repositories you want to manage. Start with read access. [Check permissions](docs/guide.md#github-access) before enabling writes.
3. Connect your account and take the guided tour. Try the practice README, switch between visual editing and Markdown, then check your preview. The practice file stays out of your repositories.

## Inside ZYNGIT

### Review commits and revisit activity

<table>
<tr>
<td width="34%" align="center">
<img src="docs/motion/activity.gif" width="246" alt="Clear hides the Activity feed, an animated Git branch appears, and Restore brings the feed back">
</td>
<td valign="middle">

**Inspect a commit.** Select **Commits** on a repository card or open a push in Activity. Expand a commit to see its author, message, SHA and file changes. Select a file to read the patch when GitHub provides one.

**Focus on new events.** Select **Clear** and confirm to hide past activity for all connected accounts on this PC. A glowing branch appears while the feed waits for the next event.

**Bring back the full timeline.** Select **Restore** to see saved events alongside new ones, even after several clears or a restart. Scroll down to load earlier entries.

ZYNGIT stores history locally. The optional agent keeps collecting activity after you quit. [History and privacy](docs/guide.md#activity-history)

</td>
</tr>
</table>

### Notifications that follow you

<table>
<tr>
<td width="48%" valign="middle">
<img src="docs/motion/alerts.gif" width="450" alt="Tour preview of a ZYNGIT popup alongside its Telegram copy">
</td>
<td width="52%" valign="middle">

**While ZYNGIT is open or in the tray**

Turn on **ZYNGIT notifications** in Settings. Get desktop popups across accounts, choose a sound and mute individual projects. No agent is required.

**After you quit ZYNGIT**

Choose **Settings → Install as service** to keep checking GitHub without a tray icon. The optional agent runs while you are signed in to Windows. Try **Quit and test after 5 seconds** to check delivery.

**On your phone**

Link Telegram and enable forwarding for copies in either mode. To preview the alerts without sending a message, try step 13 in the tour.

[Setup and privacy](docs/guide.md#notifications-and-privacy) · [Agent guide](docs/guide.md#notification-service-for-windows)

</td>
</tr>
</table>

<sub>Illustrative Telegram preview with fictional events. Checks run every 75 seconds while the PC is awake and online. GitHub events can arrive later.</sub>

**From an issue to a README edit.** Open the issue inbox, inspect a project, change a heading in the visual editor and check the Markdown and rendered preview. Nothing is committed until you save.

![ZYNGIT moving from the dashboard to the issue inbox, repository, visual editor, source and preview](docs/motion/workflow.gif)

### Four seasons in motion

Weather is on by default. **Auto** follows the calendar. Choose a season in Settings or turn off weather and waves independently. Here are all four effects side by side. In the app your selection applies to every card.

![Snow reacting to the pointer, sprouting leaves, birds at sunset and autumn rain on four repository cards](docs/motion/seasons.gif)

### The 21-step tour

Select a chapter, then open any screenshot at full size. The recordings and screenshots use the English interface with fictional projects, accounts and activity. The practice editor works locally.

<details open>
<summary><strong>01–04 &nbsp; Workspace · Accounts, search, totals and activity</strong></summary>

<table>
<tr>
<td width="50%" valign="top">
<strong>01 &nbsp; Switch accounts</strong><br>
<sub>Connect a second account and keep alerts active for both.</sub><br><br>
<a href="docs/images/01-accounts.png"><img src="docs/images/01-accounts.png" alt="Switch accounts in the ZYNGIT tour" width="430"></a>
</td>
<td width="50%" valign="top">
<strong>02 &nbsp; Find a project</strong><br>
<sub>Search, sort, or switch from cards to a list.</sub><br><br>
<a href="docs/images/02-search.png"><img src="docs/images/02-search.png" alt="Find a project in the ZYNGIT tour" width="430"></a>
</td>
</tr>
<tr>
<td width="50%" valign="top">
<strong>03 &nbsp; Read the totals</strong><br>
<sub>Inspect downloads, stars, forks, issues and followers.</sub><br><br>
<a href="docs/images/03-totals.png"><img src="docs/images/03-totals.png" alt="Read the totals in the ZYNGIT tour" width="430"></a>
</td>
<td width="50%" valign="top">
<strong>04 &nbsp; Follow activity</strong><br>
<sub>Scroll back through saved events or hide and restore local history.</sub><br><br>
<a href="docs/images/04-activity.png"><img src="docs/images/04-activity.png" alt="Follow activity in the ZYNGIT tour" width="430"></a>
</td>
</tr>
</table>

</details>

<details>
<summary><strong>05–07 &nbsp; Repositories · Project details, quick actions and issues</strong></summary>

<table>
<tr>
<td width="50%" valign="top">
<strong>05 &nbsp; Explore a repository</strong><br>
<sub>Browse files, branches, commits and releases.</sub><br><br>
<a href="docs/images/05-repository.png"><img src="docs/images/05-repository.png" alt="Explore a repository in the ZYNGIT tour" width="430"></a>
</td>
<td width="50%" valign="top">
<strong>06 &nbsp; Use quick actions</strong><br>
<sub>Pin a repository or mute its alerts.</sub><br><br>
<a href="docs/images/06-quick-actions.png"><img src="docs/images/06-quick-actions.png" alt="Use quick actions in the ZYNGIT tour" width="430"></a>
</td>
</tr>
<tr>
<td colspan="2" valign="top">
<strong>07 &nbsp; Work through issues</strong><br>
<sub>Filter by repository, reply and organize sub-issues.</sub><br><br>
<a href="docs/images/07-issues.png"><img src="docs/images/07-issues.png" alt="Work through issues in the ZYNGIT tour" width="860"></a>
</td>
</tr>
</table>

</details>

<details>
<summary><strong>08–11 &nbsp; Editor · Visual editing, Markdown, preview and commit</strong></summary>

<table>
<tr>
<td width="50%" valign="top">
<strong>08 &nbsp; Edit visually</strong><br>
<sub>Format a README with links, headings and images.</sub><br><br>
<a href="docs/images/08-visual-editor.png"><img src="docs/images/08-visual-editor.png" alt="Edit visually in the ZYNGIT tour" width="430"></a>
</td>
<td width="50%" valign="top">
<strong>09 &nbsp; Switch to Markdown</strong><br>
<sub>See how those changes look in the source.</sub><br><br>
<a href="docs/images/09-markdown.png"><img src="docs/images/09-markdown.png" alt="Switch to Markdown in the ZYNGIT tour" width="430"></a>
</td>
</tr>
<tr>
<td width="50%" valign="top">
<strong>10 &nbsp; Preview the result</strong><br>
<sub>Check the rendered document before saving.</sub><br><br>
<a href="docs/images/10-preview.png"><img src="docs/images/10-preview.png" alt="Preview the result in the ZYNGIT tour" width="430"></a>
</td>
<td width="50%" valign="top">
<strong>11 &nbsp; Review the commit</strong><br>
<sub>Check the path, branch and commit message.</sub><br><br>
<a href="docs/images/11-commit.png"><img src="docs/images/11-commit.png" alt="Review the commit in the ZYNGIT tour" width="430"></a>
</td>
</tr>
</table>

</details>

<details>
<summary><strong>12–16 &nbsp; Notifications · Windows, Telegram and the optional agent</strong></summary>

<table>
<tr>
<td width="50%" valign="top">
<strong>12 &nbsp; Choose alerts</strong><br>
<sub>Choose popup and sound settings. No agent is required while the app is running.</sub><br><br>
<a href="docs/images/12-notifications.png"><img src="docs/images/12-notifications.png" alt="Choose alerts in the ZYNGIT tour" width="430"></a>
</td>
<td width="50%" valign="top">
<strong>13 &nbsp; One event, two alerts</strong><br>
<sub>Cycle through sample stars, downloads, comments and forks.</sub><br><br>
<a href="docs/images/13-alert-preview.png"><img src="docs/images/13-alert-preview.png" alt="One event, two alerts in the ZYNGIT tour" width="430"></a>
</td>
</tr>
<tr>
<td width="50%" valign="top">
<strong>14 &nbsp; Link Telegram</strong><br>
<sub>Connect a chat and choose whether to forward alerts.</sub><br><br>
<a href="docs/images/14-telegram.png"><img src="docs/images/14-telegram.png" alt="Link Telegram in the ZYNGIT tour" width="430"></a>
</td>
<td width="50%" valign="top">
<strong>15 &nbsp; Keep checking after exit</strong><br>
<sub>Compare tray mode, dashboard startup and the notification agent.</sub><br><br>
<a href="docs/images/15-tray-startup.png"><img src="docs/images/15-tray-startup.png" alt="Keep checking after exit in the ZYNGIT tour" width="430"></a>
</td>
</tr>
<tr>
<td colspan="2" valign="top">
<strong>16 &nbsp; Test the agent</strong><br>
<sub>Quit ZYNGIT and check delivery five seconds later.</sub><br><br>
<a href="docs/images/16-agent.png"><img src="docs/images/16-agent.png" alt="Test the agent in the ZYNGIT tour" width="860"></a>
</td>
</tr>
</table>

</details>

<details>
<summary><strong>17–20 &nbsp; Appearance · All four seasons</strong></summary>

<table>
<tr>
<td width="50%" valign="top">
<strong>17 &nbsp; Winter</strong><br>
<sub>Move the pointer through falling snow.</sub><br><br>
<a href="docs/images/17-winter.png"><img src="docs/images/17-winter.png" alt="Winter in the ZYNGIT tour" width="430"></a>
</td>
<td width="50%" valign="top">
<strong>18 &nbsp; Spring</strong><br>
<sub>Watch leaves grow along the branch.</sub><br><br>
<a href="docs/images/18-spring.png"><img src="docs/images/18-spring.png" alt="Spring in the ZYNGIT tour" width="430"></a>
</td>
</tr>
<tr>
<td width="50%" valign="top">
<strong>19 &nbsp; Summer</strong><br>
<sub>Follow birds across the sunlit waves.</sub><br><br>
<a href="docs/images/19-summer.png"><img src="docs/images/19-summer.png" alt="Summer in the ZYNGIT tour" width="430"></a>
</td>
<td width="50%" valign="top">
<strong>20 &nbsp; Autumn</strong><br>
<sub>See rain and leaves drift across the card.</sub><br><br>
<a href="docs/images/20-autumn.png"><img src="docs/images/20-autumn.png" alt="Autumn in the ZYNGIT tour" width="430"></a>
</td>
</tr>
</table>

</details>

<details>
<summary><strong>21 &nbsp; Settings · Replay the tour</strong></summary>

<table>
<tr>
<td colspan="2" valign="top">
<strong>21 &nbsp; Replay the tour</strong><br>
<sub>Open Settings and select Take the ZYNGIT tour.</sub><br><br>
<a href="docs/images/21-replay.png"><img src="docs/images/21-replay.png" alt="Replay the tour in the ZYNGIT tour" width="860"></a>
</td>
</tr>
</table>

</details>

## Useful shortcuts

| Action | Shortcut |
| --- | --- |
| Find a repository | **Ctrl + K** |
| Commit from the editor | **Ctrl + S** |
| Move through the tour | **←** and **→** |
| Close a dialog or skip the tour | **Esc** |

## What the numbers mean

- The dashboard lists repositories owned by the selected GitHub account. It does not mix in projects you can access only through an organization or collaboration.
- **Downloads** counts downloads of files attached to GitHub releases. GitHub's **Code → Download ZIP** source archives are outside that count.
- ZYNGIT checks for changes every 75 seconds while the app or agent is running. Some event and release checks rotate across repositories, and GitHub may delay events.

## Privacy and source

The Windows client stores GitHub tokens in Windows Credential Manager. GitHub requests go directly to GitHub. Telegram forwarding is optional. Enabling it sends popup content from all connected accounts, including potentially private names and titles, through a hosted relay to your chat. [Read the guide](docs/guide.md) before connecting.

The desktop client is open source under the [MIT License](LICENSE). The hosted Telegram service is separate. ZYNGIT is an independent project and is not affiliated with GitHub.

<details>
<summary><strong>Build and test the Windows client</strong></summary>

Use stable Rust for Windows x64, a compatible linker, Windows build tools and WebView2. The release uses the GNU toolchain with MinGW-w64 and `windres`. The frontend is bundled. No JavaScript build is required.

```powershell
cargo build --release --locked
cargo test --release --locked
```

Both executables are in `target/release`. Keep the matching WebView2 loader beside it. For the interface tests, install Python, Playwright and Google Chrome, then run the following commands.

```powershell
python -B tests/ui.py
python -B tests/tour_test.py
python -B tests/service_test.py
python -B tests/activity_test.py
```

The interface tests use simulated accounts and a mock desktop bridge. Only run optional live tests deliberately. Third-party assets retain their [own licenses](ui/licenses.txt).

</details>
