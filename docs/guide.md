# ZYNGIT for Windows

[Download v0.4.3](https://github.com/zyntarvo/ZYNGIT/releases/tag/v0.4.3) · [Screenshots](../README.md#inside-zyngit)

## Verify the download

Download the Windows ZIP and `SHA256SUMS.txt` from the same release. Check the archive before extracting it.

```powershell
Get-FileHash -Algorithm SHA256 .\ZYNGIT-0.4.3-Windows-x64.zip
```

Compare the result with the line for the ZIP. The Windows build is unsigned. Extract the entire archive and keep the loader DLL next to ZYNGIT.exe. If the app does not start, check that the [WebView2 Runtime](https://developer.microsoft.com/microsoft-edge/webview2/) is installed. To update, quit the app from the tray before replacing the folder. If you move it, toggle Windows startup off and back on to update the path.

## GitHub access

Use [GitHub's token settings](https://github.com/settings/personal-access-tokens/new) to select repositories and grant only the permissions you use. A short expiration limits exposure.

| Feature | Permission to consider |
| --- | --- |
| Browse files, READMEs and releases | Contents, read |
| Commit a file or README | Contents, write |
| Read or manage issues | Issues, read or write as needed |
| Count and view pull requests | Pull requests, read |
| Edit description and homepage | Administration, write |

Some notification, profile and contribution data can depend on the token type. GitHub rules and branch protections still apply. Use one token per account. Never paste tokens into issues or screenshots.

**Switch accounts** using the profile button. In a narrow window use the bell → Manage accounts. Disconnecting deletes the local credential. To invalidate a token on GitHub, revoke it in [GitHub settings](https://github.com/settings/tokens).

## First steps

- Use **Ctrl + K** to filter repositories. In the **…** menu, pin frequently used projects. The bell on a card toggles alerts for that repository.
- Open **Issues** in the summary to filter by repository. On a card, open the issue or pull request count to focus on that project.
- Open **Files** and select a branch before editing. Visual editing is for Markdown. Local preview runs in the app. GitHub preview sends text to the GitHub Markdown API. **Save to GitHub** creates a commit in the displayed branch.
- **Settings → Take the ZYNGIT tour** replays the guide. Weather is enabled on first use. Auto follows calendar months, or you can select a season.

## Notifications and privacy

The app needs to be running for checks and forwarding. It compares in-memory snapshots. Counts can increase by more than one between checks. Downloads are aggregate release asset counts and do not identify individual people. If GitHub denies a request, check your token and rate limit before relying on the totals.

Account identifiers, preferences, pins and muted repositories are kept in the local app profile. The Windows credential store holds access tokens and the optional Telegram device credential. GitHub content can contain external images. Rendering these may contact supported image hosts.

**Telegram is opt-in.** In Settings, choose Telegram → Open Telegram, then press Start in the private bot chat. This confirms the device and enables forwarding. Keep the link private. Alternatively, send `/connect` to the bot and paste the five-minute code in **Enter code manually**. Confirm the recipient before enabling.

The relay receives popup titles, account names and message text, which may include private repository and issue names. It does not receive your GitHub token. The test notification is forwarded when linked. Pause forwarding or disconnect this PC from Settings. Sending `/stop` to the bot disconnects all devices for that chat.
