import 'dotenv/config';
import express from 'express';
import { Resend } from 'resend';
import cors from 'cors';

const app = express();
app.use(cors());
app.use(express.json());

const resend = new Resend(process.env.RESEND_API_KEY);
const fromEmail = process.env.RESEND_FROM_EMAIL || 'onboarding@resend.dev';

app.post('/send', async (req, res) => {
  const { to, subject, body, fromName, smtpUser } = req.body;

  if (!to || !subject || !body) {
    return res.status(400).json({ error: "Missing required fields." });
  }

  try {
    const data = await resend.emails.send({
      from: `${fromName || 'MailApp User'} <${fromEmail}>`,
      to: [to],
      subject: subject,
      text: body,
      reply_to: smtpUser, // So replies go back to the original sender
    });

    if (data.error) {
      console.error("Resend API error:", data.error);
      return res.status(500).json({ error: data.error.message });
    }

    console.log("Successfully sent external email via Resend to:", to);
    res.status(200).json({ success: true, messageId: data.data?.id });
  } catch (error) {
    console.error("Server error:", error);
    res.status(500).json({ error: error.message });
  }
});

const PORT = 3001;
app.listen(PORT, () => {
  console.log(`Resend backend serving at http://localhost:${PORT}`);
});
