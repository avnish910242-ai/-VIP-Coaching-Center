# V.I.P. Coaching Center

A responsive coaching website built with HTML, CSS, and vanilla JavaScript, plus a Node.js backend using built-in modules only. No extra npm dependencies are required.

## Project structure

```text
VIP-Coaching-Center-Website/
├── assets/
│   └── logo.svg
├── backend/
│   └── server.js
├── data/
│   ├── .gitkeep
│   └── enquiries.json       # local enquiry records; ignored by Git
├── frontend/
│   ├── index.html
│   ├── ai-tutor.html
│   ├── css/
│   ├── images/
│   └── js/
├── .gitignore
├── .env.example
├── package.json
└── README.md
```

## Run locally

1. Install Node.js 18 or newer.
2. Open this project folder in a terminal.
3. Run `npm start`.
4. Open [http://localhost:3000](http://localhost:3000).

Run `npm run check` to check the server and browser JavaScript syntax. The app uses no installed packages, so `npm install` is not required.

## Website features

- Home, about, classes and fees, facilities, teacher, contact, and admission enquiry sections.
- Responsive mobile navigation, coaching-center SVG logo, call and WhatsApp links.
- Admission enquiry API at `POST /api/enquiries` (`POST /api/admissions` remains available) with server-side validation and local JSON storage at `data/enquiries.json`.
- Health check at `GET /api/health`.
- AI Learning Tutor with Study, Practice, Homework, Personal Learning, and Moral Education modes. It asks the learner's class in chat and stores it per browser; subject can be stated naturally in a message.

Admissions contain contact details and are stored locally in `data/enquiries.json`. That file is ignored by Git and is not exposed by the web server. Keep the file private and back it up securely if needed.

## Gemini AI Tutor setup

The website, admission form, and contact links work without an AI key. To enable Chat, Hindi explanations, quizzes, and homework help:

1. In Windows Explorer or VS Code, open the project root (the same folder as `package.json`).
2. Copy `.env.example` to a new file named `.env` in that folder.
3. Edit `.env` and replace `your-gemini-api-key` with your Google AI Studio API key. Keep the key in this server-only file; never put it in `frontend/` or commit it.
4. Restart the server with `npm start`.

The `.env` file is ignored by Git. You do not need to paste the key into chat or add it to browser code. Example `.env`:

```powershell
GEMINI_API_KEY=your-gemini-api-key
TUTOR_DAILY_LIMIT=300
PORT=3000
```

The model is fixed to Google's stable `gemini-3.5-flash-lite` so the app will not accidentally switch to a paid model through an environment override. Google lists free standard-tier input and output pricing for this model, and it supports text and image input. The older `gemini-3.5-flash` ID is deprecated and Google says it is no longer selectable in AI Studio, so this project uses the Flash-Lite ID instead. The API key is sent only from the backend to Google; chat turns use `store: false`. For multi-turn context, the server retains interaction steps in memory for up to one hour, then expires them. Sessions are not written to disk. Tutor requests have a 30-second timeout, 8 requests per IP per minute, a global daily cap of 300 calls (`TUTOR_DAILY_LIMIT` can override it), a four-request concurrency cap, and a 600-token response limit. These limits are held in memory and reset when the server restarts. On Gemini quota or rate-limit `429`, the Tutor shows a simple Hindi message asking the student to try again later.

Chat messages and homework images are sent to Google Gemini to generate answers. Chat history and the learner's class preference are saved in that browser's local storage; opening the Tutor starts a new chat, and earlier chats remain available in History. The server keeps Gemini interaction context in memory for up to one hour and does not write tutor sessions to disk. AI can make mistakes; check important answers with the textbook or teacher.

## Coaching details

- Classes 1–8, Hindi medium, all subjects
- Class 1–5: ₹150/month; Class 6–8: ₹200/month
- Admission fee: FREE
- Class time: 4:30 PM–6:00 PM
- Teacher/Admin: RadheShyam Kumar
- Location: Sagidih
- Contact: 8757711844
