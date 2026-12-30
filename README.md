# One Ward One Bin

A local community platform for Kerala residents to document waste issues, organise cleanups and discuss solutions.

![Community preview](preview.png)

## Try it locally

Install Node.js 24 with npm. From this directory run

```sh
npm ci
npm start
```

Visit http://127.0.0.1:4317 and choose **Join community**. Use a test email and a unique password. Run `npm test` for isolated service checks.

- Browse sample posts or search by author, place and message.
- Share text, JPG, PNG, MP4 or WebM content up to 30 MB per file. Playback depends on the browser codec.
- Use the same locality spelling on two accounts to try the ward feed. Like, save, comment or hide posts.
- Choose **Report an issue**. Only the author can mark it in progress, resolved or reported again. These updates are self-reported. No reports are forwarded to government services.
- Sample names, activity and counts are fictional. The sample cleanup photograph was generated with AI.

## Pilot boundaries

The Node server binds to loopback only. Links work on the same local server. The SQLite database, sessions and original uploads live in the ignored `data/` directory. Set `DATA_DIR` to choose another directory and `PORT` to change the listening port. Source publication does not publish local accounts or media.

Do not expose this development server to the internet. Files receive basic signature checks only and may contain location metadata. Use non-sensitive test material. A public launch needs moderation, abuse prevention, metadata removal, transcoding, authenticated account recovery, secure hosting, storage limits and an agreed local response process.

## Stack

Node.js, built-in SQLite, Express, Multer, Manrope and Lucide. No API keys or external database are needed.
