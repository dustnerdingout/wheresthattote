# App waitlist: Google Sheet setup (about 5 minutes)

Signups from the website's "Get the app" page land in a Google Sheet you own.

## 1. Make the Sheet and script
1. Create a new Google Sheet. Name it "Where's That Tote waitlist".
2. Click **Extensions > Apps Script**.
3. Delete what's there, paste everything from `tools/waitlist/Code.gs`, and click **Save** (the disk icon).

## 2. Deploy it as a web app
1. Click **Deploy > New deployment**.
2. Click the gear next to "Select type" and choose **Web app**.
3. Set **Execute as: Me** and **Who has access: Anyone**.
4. Click **Deploy**, then **Authorize access** and allow it. Google may warn that the app isn't verified: click **Advanced > Go to (project name)**. It's your own script.
5. Copy the **Web app URL**. It ends in `/exec`.

Check it works: open that URL in your browser. You should see `{"ok":true,"waitlist":"running"}`.

## 3. Connect the website
1. Vercel > your project > **Settings > Environment Variables**.
2. Add `VITE_WAITLIST_URL` = the `/exec` URL. Pick all environments.
3. **Deployments > ... > Redeploy.**

The "Get the app" links appear once that's set. Until then they stay hidden.

## Changing the script later
After editing, use **Deploy > Manage deployments > pencil icon > Version: New version > Deploy**.
That keeps the same URL. ("New deployment" makes a new URL, and you'd have to update Vercel.)

## Your list
- One row per person: Date, Email, Platform (iPhone or Android), Source.
- Repeats are skipped. Bots get caught by a hidden field.
- Use it only for Where's That Tote's own marketing (launch, news, offers). Never sell or share it. That's the promise in the privacy policy (`/privacy`).
- Every email you send needs a way to unsubscribe ("reply STOP" or a link). Delete anyone who asks.

Docs: https://developers.google.com/apps-script/guides/web
