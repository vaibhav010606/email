CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Safely clear existing tables/triggers to rebuild the schema from scratch without errors!
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
DROP FUNCTION IF EXISTS handle_new_user() CASCADE;
DROP VIEW IF EXISTS emails_with_users;
DROP TABLE IF EXISTS emails CASCADE;
DROP TABLE IF EXISTS profiles CASCADE;

-- Profiles Table
CREATE TABLE profiles (
  id UUID REFERENCES auth.users(id) PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  full_name TEXT,
  avatar_url TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Emails Table
CREATE TABLE emails (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  sender_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  recipient_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  subject TEXT NOT NULL,
  body TEXT NOT NULL,
  is_read BOOLEAN DEFAULT false,
  is_starred BOOLEAN DEFAULT false,
  is_deleted BOOLEAN DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE emails ENABLE ROW LEVEL SECURITY;

-- Profiles Policies
CREATE POLICY "Users can view their own profile" ON profiles
  FOR SELECT USING (auth.uid() = id);

CREATE POLICY "Users can update their own profile" ON profiles
  FOR UPDATE USING (auth.uid() = id);

CREATE POLICY "Users can view other users' basic info" ON profiles
  FOR SELECT USING (true); -- allowed to look up email to full_name etc for sending emails

-- Emails Policies
CREATE POLICY "Users can view emails they sent" ON emails
  FOR SELECT USING (auth.uid() = sender_id);

CREATE POLICY "Users can view emails they received" ON emails
  FOR SELECT USING (auth.uid() = recipient_id);

CREATE POLICY "Users can insert emails they send" ON emails
  FOR INSERT WITH CHECK (auth.uid() = sender_id);

CREATE POLICY "Recipients can update received emails" ON emails
  FOR UPDATE USING (auth.uid() = recipient_id);

CREATE POLICY "Senders can update sent emails" ON emails
  FOR UPDATE USING (auth.uid() = sender_id);

-- Indexes for Performance
CREATE INDEX idx_emails_sender ON emails(sender_id);
CREATE INDEX idx_emails_recipient ON emails(recipient_id);
CREATE INDEX idx_emails_created_at ON emails(created_at DESC);
CREATE INDEX idx_emails_flags ON emails(is_read, is_starred, is_deleted);

-- Triggers
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, avatar_url)
  VALUES (new.id, new.email, new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'avatar_url');
  RETURN new;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE PROCEDURE handle_new_user();

CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_profiles_updated_at
  BEFORE UPDATE ON profiles
  FOR EACH ROW EXECUTE PROCEDURE update_updated_at_column();

CREATE TRIGGER update_emails_updated_at
  BEFORE UPDATE ON emails
  FOR EACH ROW EXECUTE PROCEDURE update_updated_at_column();

-- Views
CREATE VIEW emails_with_users AS
SELECT 
  e.*,
  s.email as sender_email,
  s.full_name as sender_name,
  s.avatar_url as sender_avatar_url,
  r.email as recipient_email,
  r.full_name as recipient_name,
  r.avatar_url as recipient_avatar_url
FROM emails e
JOIN profiles s ON e.sender_id = s.id
JOIN profiles r ON e.recipient_id = r.id;
