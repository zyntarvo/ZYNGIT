# ZYNGIT for Windows

[Download v0.5.2](https://github.com/zyntarvo/ZYNGIT/releases/tag/v0.5.2) · [Screenshots](../README.md#inside-zyngit)

## Verify the download

Download the Windows ZIP and `SHA256SUMS.txt` from the same release. Check the archive before extracting it.

```powershell
Get-FileHash -Algorithm SHA256 .\ZYNGIT-0.5.2-Windows-x64.zip
```

Compare the result with the line for the ZIP. The Windows build is unsigned. Extract the entire archive and keep both EXE files and the loader DLL together. If the app does not start, check that the [WebView2 Runtime](https://developer.microsoft.com/microsoft-edge/webview2/) is installed. To update, uninstall the optional agent in Settings if enabled, quit the app from the tray, then replace the program files. Reinstall the agent if you want alerts after quitting. If you move it, toggle Windows startup off and back on to update the path.

## GitHub access

Use [GitHub's token settings](https://github.com/settings/personal-access-tokens/new) to select repositories and grant only the permissions you use. A short expiration limits exposure.

| Feature | Permission to consider |
| --- | --- |
| Browse files, commits, READMEs and releases | Contents, read |
| Commit a file or README | Contents, write |
| Read or manage issues | Issues, read or write as needed |
| Count and view pull requests | Pull requests, read |
| Edit description and homepage | Administration, write |

Some notification, profile and contribution data can depend on the token type. GitHub rules and branch protections still apply. Use one token per account. Never paste tokens into issues or screenshots.

**Switch accounts** using the profile button. In a narrow window use the bell → Manage accounts. Disconnecting deletes the local credential. To invalidate a token on GitHub, revoke it in [GitHub settings](https://github.com/settings/tokens).

## First steps

- Use **Ctrl + K** to filter repositories. In the **…** menu, pin frequently used projects. The bell on a card toggles alerts for that repository.
- Open **Issues** in the summary to filter by repository. On a card, open the issue or pull request count to focus on that project.
- Select **Commits** on a card or open a push in Activity. Expand a commit to inspect the author, message, SHA and changed files. Expand a file to read its patch when available. Use **View on GitHub** for the full page.
- Open **Files** and select a branch before editing. Visual editing is for Markdown. Local preview runs in the app. GitHub preview sends text to the GitHub Markdown API. **Save to GitHub** creates a commit in the displayed branch.
- **Settings → Take the ZYNGIT tour** replays the guide. Weather is enabled on first use. Auto follows calendar months, or you can select a season.

## Activity history

Activity shows events for connected accounts. Scroll down to load older entries. Select an event to open its repository, issue or release. The app and the optional agent share a local SQLite database that stores event details, including repository names, actors, notification titles and timestamps. Entries have no automatic expiry or fixed count limit. Access to the Windows profile can expose this data.

**Clear** hides the local history of all connected accounts after confirmation. It keeps the records on this PC, including any private titles. **Restore** shows all saved events again, including events from before previous clears, alongside new activity. Neither action changes GitHub, Telegram, sign-ins or notification settings. Activity deleted by older versions cannot be restored.

If you upgrade from a version before 0.5.1, ZYNGIT can import recent activity still available through GitHub. Version 0.5.1 and later store the feed on this PC. Events no longer available through GitHub may be missing. Release downloads are counter changes and cannot be reconstructed individually.

## Notifications and privacy

**No agent is required when ZYNGIT is open or in the system tray.** Turn on ZYNGIT notifications in Settings. Use the bell on a repository to mute it. The optional [notification agent](#notification-service-for-windows) takes over only after you fully exit the desktop client.

| Windows session | Desktop popups | Telegram with forwarding enabled |
| --- | --- | --- |
| Dashboard open or in the tray | Yes | Yes |
| App closed, agent installed and running | Yes | Yes |
| App closed, agent off | No | No |
| PC asleep, off or signed out | No | No |

These modes assume notifications are enabled, the repository is unmuted and the PC is online. GitHub permissions, rate limits and event delays affect what you receive. Checks normally run every 75 seconds.

**Preview safely.** Step 13 of the tour uses sample events and never sends anything. **Test notification** in Settings displays a real popup and forwards it if Telegram is active.

ZYNGIT compares snapshots. Counts can increase by more than one between checks. Downloads are aggregate release asset counts and do not identify individual people. If GitHub denies a request, check your token and rate limit before relying on the totals.

Account identifiers, preferences, pins and muted repositories are kept in the local app profile. The Windows credential store holds access tokens and the optional Telegram device credential. GitHub content can contain external images. Rendering these may contact supported image hosts.

**Telegram is opt-in.** In Settings, choose Telegram → Open Telegram, then press Start in the private bot chat. This confirms the device and enables forwarding. Keep the link private. Alternatively, send `/connect` to the bot and paste the five-minute code in **Enter code manually**. Confirm the recipient before enabling.

The relay receives popup titles, account names and message text, which may include private repository and issue names. It does not receive your GitHub token. The test notification is forwarded when linked. Pause forwarding or disconnect this PC from Settings. Sending `/stop` to the bot disconnects all devices for that chat.


## Notification service for Windows

1. Keep **ZYNGIT.exe**, **ZYNGIT-Monitor.exe** and **WebView2Loader.dll** in the same folder. Sign in to GitHub, enable notifications and connect Telegram if you want messages there as well.
2. Open **Settings → Install as service**. Review the delivery settings and select **Install as service**. This registers a background agent for your Windows user. No administrator privileges are needed.
3. Select **Quit and test after 5 seconds**. ZYNGIT exits, including its tray icon. The agent shows a sample popup and sends a copy to Telegram if forwarding is active.

The agent starts at Windows sign-in. Keep the PC awake, signed in and online. The agent does not run while you are signed out. The desktop app handles events while it is open. After exit, the agent takes over without a dashboard or tray icon. To keep the dashboard from starting in the tray at login, turn off **Run at Windows startup** separately.

The desktop and agent share local settings, account and repository names, muted repositories, event identifiers and counters to recognize new changes. Credentials stay in Windows Credential Manager. Closing ZYNGIT leaves the agent running until you choose **Settings → Notification service → Stop and uninstall service**. Do this before moving or replacing the files. Disconnecting an account removes it from monitoring.
