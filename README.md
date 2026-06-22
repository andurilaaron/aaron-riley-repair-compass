# Aaron/Riley Repair Compass

A phone-first static web app for Aaron to process disappointment, triggers, boundaries and follow-through issues during the Riley/Aaron repair period.

The app is built around a structured decision model:

- Fact versus story
- Explicit agreement versus assumed expectation
- Practical impact versus emotional impact
- Present-day validity
- Trigger load
- Pressure risk
- Riley's likely capacity and safety/space boundary
- Aaron's urge to pursue, flood, explain, protest or seek reassurance
- Whether the issue should be discussed now, discussed later, taken to support, processed internally, or only logged as data

## Key outputs

Each incident produces:

- A recommendation
- Present-day validity score
- Trigger-load score
- Pressure-risk score
- Reasons for the decision
- Next steps
- A suggested clean message or a no-message stance
- A printable record

## Phone use

Deploy to Vercel, open the URL on your phone, then choose **Add to Home Screen**.

## Vercel deploy

This is a static app. No build step is required.

1. Create a GitHub repository, for example `aaron-riley-repair-compass`.
2. Upload these files.
3. In Vercel, import the GitHub repository.
4. Framework preset: **Other** or **Static**.
5. Build command: leave blank.
6. Output directory: leave blank or `/`.
7. Deploy.

## Privacy and storage

Logs are stored only in the browser on the device using `localStorage`. There is no backend database in this version.

Use **Export JSON** to back up logs. Use **Print / PDF** to save a dated report.

## Important boundary

This app is not a case file against Riley. It is a behavioural and regulation tool for Aaron. Its main question is not “who is wrong?” but “what is the safest, clearest, most adult next move?”

## Scientific frame used

The app translates several evidence-informed clinical ideas into practical prompts: CBT fact/story separation, nervous-system activation and window-of-tolerance logic, attachment-threat detection, DBT-style pause/urge surfing, soft start-up communication, and behavioural pattern tracking.

It is not therapy, diagnosis, legal advice or a substitute for crisis support.
