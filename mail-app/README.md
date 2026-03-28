# MailApp with Supabase

A full-featured email application built with React and Supabase. Features include complete user authentication, a working email inbox, composed messages, real-time-like fetching, starring, reading/unread management, and move-to-trash functionalities.

## Features
- **User Authentication**: Sign up, sign in, sign out using Supabase Auth.
- **Mail Folders**: Inbox, Sent, Starred, and Trash.
- **Email Operations**: Compose, send, star, mark as read, delete, search.
- **Responsive UI**: Works perfectly on desktop and mobile devices.
- **Modern Design**: Clean and professional look using Tailwind CSS and Lucide React icons.

## Prerequisites
- Node.js installed
- A Supabase account

## Setup Instructions

1. **Create Supabase Project**
   Go to [Supabase](https://supabase.com), sign in, and create a new project. 

2. **Get Credentials**
   In your Supabase project dashboard, go to Settings -> API to find your Project URL and anon key.

3. **Run Database Schema**
   Navigate to the SQL Editor in your Supabase dashboard. Copy the contents of `supabase-schema.sql` and run it to create tables, setup triggers, and enforce Row Level Security.

4. **Configure Application**
   Open `mail-app.jsx` and replace `YOUR_SUPABASE_URL` and `YOUR_SUPABASE_ANON_KEY` with the credentials obtained in Step 2.

5. **Install Dependencies**
   Run the following command in the project directory:
   ```bash
   npm install
   ```

6. **Run the App**
   Start the development server:
   ```bash
   npm run dev
   ```

## Usage
- Sign up by providing your email, full name, and password. Supabase may send an email verification link depending on your setup. You can disable email confirmation for testing via Supabase dashboard.
- Send an email by clicking the 'Compose' button and typing a registered user's email address.
- Click an email in the Inbox to read it. Use the star or trash icon to organize your emails.

## Security Features
- Row Level Security (RLS) ensures users can only see their own emails.
- Passwords and auth session tokens are securely handled by Supabase Auth.
- Profiles are automatically managed via Postgres triggers on new user sign-ups.

## Tech Stack
- React
- Vite
- Tailwind CSS
- Supabase
- Lucide React

## Troubleshooting
- "Recipient not found": Make sure you entered an email that already registered in the system.
- Permission denied: Double check your RLS policies in Supabase if requests are being blocked.
