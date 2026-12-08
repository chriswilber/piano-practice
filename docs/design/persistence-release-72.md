# Release 72 · Persistence and recovery

The service worker caches the persistence modules with the application. Practice and editing continue in the browser when offline. The existing local library and JSON backup format remain readable. Browser checkpoint records are kept separately from the committed library.

## Browser recovery

The app checkpoints changed drafts and active practice every ten seconds and when the page is hidden, when the browser gives it time to do so. The **Unsaved activities** footer also offers **Checkpoint now**. It shows red until the browser confirms the checkpoint and amber for work checkpointed here or awaiting permanent save. Use **Recover** to reopen a checkpoint as unfinished work. Playback resumes only on request. A nested editor recovers as an independent draft and any contextual selection can be made again. Finished section recordings travel with the session snapshot. Recording in progress can only be recovered after the browser finishes preparing playable audio.

## Permanent storage

Dropbox App Folder storage uses a browser OAuth authorization code with PKCE and an app-folder refresh token. Create a scoped Dropbox API app with **App folder** access, allow public clients, enable `files.content.read` and `files.content.write`, and register `https://chriswilber.github.io/piano-practice/` as the redirect URI. Enter the public app key in **Settings → Permanent storage** on each device and authorize the same Dropbox account and app. The refresh token stays in that browser and is omitted from all backups. No application server or app secret is required.

Save writes to the existing browser library first and queues the committed snapshot for Dropbox. Reconnection, app focus, and **Check Dropbox** retry pending saves. The footer reports the permanent save only after Dropbox acknowledges the write. The other device checks when opened or focused. Unfinished work remains on the device where it was created. A Dropbox revision conflict preserves both libraries and asks which to use. Before choosing a replacement, the app exports the displaced library. A newer revision arriving while a conflict is being resolved fails the conditional write and can be checked again.

Browser storage limits also apply to recordings in checkpoints and saved sessions. If storage fills, the app shows the failed write and retains the in-memory activity. An explicit JSON backup remains available for the committed library.

## Acceptance

| Increment | Verify |
| --- | --- |
| Local recovery | Change an unsaved lesson, checkpoint and reload. Recover field values and invalid values. Cancel and reload to verify removal. Repeat for rhythm, plan and a nested rhythm edit. |
| Practice | Play and listen through complete bars. Confirm Demo leaves practice repetitions alone. Reload after a checkpoint and confirm settings, passage, position, ratings, notes and finished recordings. |
| Exposure | Confirm red becomes amber only after a successful checkpoint. Test idle, a full bar with red still visible, quota failure and saving with another draft open. |
| Dropbox | Save from one device and open the other. Save while offline and reconnect. Simulate failure and retry. Make independent changes on two devices and check the conflict and exported backup. Verify history and recordings on both devices. |
| Physical acceptance | Repeat recovery and Dropbox sign-in in Safari and the installed iPad app. Confirm legibility and touch behaviour on iPad. Chris owns physical acceptance. |
