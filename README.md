# FINDECIDE
1. python -m venv venv
2. venv\Scripts\activate
3. pip install -r requirements.txt
4. python app.py   then open http://127.0.0.1:5000

## AI assistant (optional)
The chat button needs an API key, kept on the server only.
1. Copy `.env.example` to a new file named `.env` in this folder.
2. Put your key after `ANTHROPIC_API_KEY=` and save.
3. Restart `python app.py`.
Without a key the chat opens and explains that it is not set up yet. Everything else works normally.
