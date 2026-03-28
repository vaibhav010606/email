import React, { useState, useEffect } from 'react';
import { createClient } from '@supabase/supabase-js';
import { 
  Mail, Send, Inbox, Star, Trash2, Edit, LogOut, 
  User, Search, Plus, ArrowLeft, Clock 
} from 'lucide-react';

const supabaseUrl = 'https://cbktojglxmcrlycyupaf.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImNia3RvamdseG1jcmx5Y3l1cGFmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzQ2MDE2MjIsImV4cCI6MjA5MDE3NzYyMn0.9RV2AiUBHYGudyDPS0y4y2Yyq2bwSlsoFU2Ne60VAPE';
const supabase = createClient(supabaseUrl, supabaseKey);

export default function MailApp() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState('inbox'); // 'inbox', 'sent', 'starred', 'trash'
  const [emails, setEmails] = useState([]);
  const [selectedEmail, setSelectedEmail] = useState(null);
  const [composing, setComposing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  
  // Auth Form State
  const [authMode, setAuthMode] = useState('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  // Compose State
  const [composeData, setComposeData] = useState({ to: '', subject: '', body: '' });
  const [sendLoading, setSendLoading] = useState(false);

  useEffect(() => {
    checkUser();
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user || null);
    });
    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (user) {
      fetchEmails();
      setSelectedEmail(null); 
      setComposing(false);
    }
  }, [user, view]);

  const checkUser = async () => {
    try {
      const { data: { session }, error } = await supabase.auth.getSession();
      if (error) throw error;
      setUser(session?.user || null);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleAuth = async (e) => {
    e.preventDefault();
    setAuthLoading(true);
    try {
      if (authMode === 'signup') {
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: { full_name: fullName }
          }
        });
        if (error) throw error;
        alert('Check your email for the login link or proceed to sign in if auto-confirmed!');
        setAuthMode('signin');
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email,
          password
        });
        if (error) throw error;
      }
    } catch (err) {
      alert(err.message);
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await supabase.auth.signOut();
    } catch (err) {
      alert(err.message);
    }
  };

  const fetchEmails = async () => {
    setLoading(true);
    try {
      let query = supabase.from('emails').select(`
        *,
        sender:profiles!sender_id(email, full_name, avatar_url),
        recipient:profiles!recipient_id(email, full_name, avatar_url)
      `).order('created_at', { ascending: false });

      if (view === 'inbox') {
        query = query.eq('recipient_id', user.id).eq('is_deleted', false);
      } else if (view === 'sent') {
        query = query.eq('sender_id', user.id).eq('is_deleted', false);
      } else if (view === 'starred') {
        query = query.eq('recipient_id', user.id).eq('is_starred', true).eq('is_deleted', false);
      } else if (view === 'trash') {
        // Trash implies we received it (as per requirement "For 'trash': Filter emails where recipient_id = current user AND is_deleted = true")
        query = query.eq('recipient_id', user.id).eq('is_deleted', true);
      }

      const { data, error } = await query;
      if (error) throw error;
      setEmails(data || []);
    } catch (err) {
      alert(`Error fetching emails: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  const sendEmail = async (e) => {
    e.preventDefault();
    if (!composeData.to || !composeData.subject || !composeData.body) {
      alert("Please fill in all fields.");
      return;
    }
    setSendLoading(true);
    try {
      // Look up recipient by email
      const { data: profiles, error: profileErr } = await supabase
        .from('profiles')
        .select('id')
        .ilike('email', composeData.to.trim())
        .single();
        
      if (!profileErr && profiles) {
        // Internal Send (to another user on specific app)
        const { error: insertErr } = await supabase
          .from('emails')
          .insert({
            sender_id: user.id,
            recipient_id: profiles.id,
            subject: composeData.subject,
            body: composeData.body,
          });
        if (insertErr) throw insertErr;
      } else {
        // External Send via backend API
        console.log("Recipient not registered locally, sending externally via Resend API...");
        const res = await fetch('http://localhost:3001/send', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            to: composeData.to.trim(),
            subject: composeData.subject,
            body: composeData.body,
            fromName: user.user_metadata?.full_name || user.email,
            smtpUser: user.email
          })
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error("Failed to send external email: " + (data.error || 'Unknown error.'));
        }
      }

      alert("Email sent successfully!");
      setComposeData({ to: '', subject: '', body: '' });
      setComposing(false);
      if (view === 'sent') fetchEmails();
    } catch (err) {
      alert(err.message);
    } finally {
      setSendLoading(false);
    }
  };

  const openEmail = async (emailItem) => {
    setSelectedEmail(emailItem);
    if (!emailItem.is_read && emailItem.recipient_id === user.id) {
      markAsRead(emailItem.id);
    }
  };

  const markAsRead = async (emailId) => {
    try {
      const { error } = await supabase
        .from('emails')
        .update({ is_read: true })
        .eq('id', emailId);
      
      if (error) throw error;
      
      setEmails(emails.map(e => e.id === emailId ? { ...e, is_read: true } : e));
      if (selectedEmail?.id === emailId) {
        setSelectedEmail({ ...selectedEmail, is_read: true });
      }
    } catch (err) {
      console.error("Error marking as read:", err.message);
    }
  };

  const toggleStar = async (emailId, currentStarred, e) => {
    if (e) e.stopPropagation();
    try {
      const newStarred = !currentStarred;
      const { error } = await supabase
        .from('emails')
        .update({ is_starred: newStarred })
        .eq('id', emailId);
        
      if (error) throw error;
      
      setEmails(emails.map(mail => mail.id === emailId ? { ...mail, is_starred: newStarred } : mail));
      if (selectedEmail?.id === emailId) {
        setSelectedEmail({ ...selectedEmail, is_starred: newStarred });
      }
      
      if (view === 'starred' && !newStarred) {
        setEmails(prev => prev.filter(mail => mail.id !== emailId));
        if (selectedEmail?.id === emailId) setSelectedEmail(null);
      }
    } catch (err) {
      alert("Error starring email: " + err.message);
    }
  };

  const deleteEmail = async (emailId, e) => {
    if (e) e.stopPropagation();
    try {
      const { error } = await supabase
        .from('emails')
        .update({ is_deleted: true })
        .eq('id', emailId);
        
      if (error) throw error;
      
      setEmails(emails.filter(mail => mail.id !== emailId));
      if (selectedEmail?.id === emailId) setSelectedEmail(null);
    } catch (err) {
      alert("Error deleting email: " + err.message);
    }
  };

  const filteredEmails = emails.filter(email => {
    const searchLower = searchQuery.toLowerCase();
    return (
      email.subject.toLowerCase().includes(searchLower) ||
      email.body.toLowerCase().includes(searchLower) ||
      email.sender?.email.toLowerCase().includes(searchLower) ||
      email.sender?.full_name?.toLowerCase().includes(searchLower) ||
      email.recipient?.email.toLowerCase().includes(searchLower) ||
      email.recipient?.full_name?.toLowerCase().includes(searchLower)
    );
  });

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    const today = new Date();
    if (date.toDateString() === today.toDateString()) {
      return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    }
    return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
  };

  if (loading && !user) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-8">
          <div className="flex flex-col items-center text-center mb-8">
            <div className="bg-indigo-100 p-3 rounded-full mb-4">
              <Mail className="w-8 h-8 text-indigo-600" />
            </div>
            <h1 className="text-2xl font-bold text-gray-800">MailApp</h1>
            <p className="text-gray-500 text-sm mt-1">Sign in to your account</p>
          </div>

          <form onSubmit={handleAuth} className="space-y-4">
            {authMode === 'signup' && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Full Name</label>
                <input 
                  type="text" 
                  required
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-all"
                  value={fullName}
                  onChange={e => setFullName(e.target.value)}
                />
              </div>
            )}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
              <input 
                type="email" 
                required
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-all"
                value={email}
                onChange={e => setEmail(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Password</label>
              <input 
                type="password" 
                required
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-all"
                value={password}
                onChange={e => setPassword(e.target.value)}
              />
            </div>
            
            <button 
              type="submit"
              disabled={authLoading}
              className="w-full bg-blue-600 hover:bg-blue-700 text-white font-medium py-3 px-4 rounded-lg transition-colors flex justify-center items-center h-12 disabled:opacity-70 mt-6"
            >
              {authLoading ? (
                <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div>
              ) : (
                authMode === 'signin' ? 'Sign In' : 'Create Account'
              )}
            </button>
          </form>
          
          <div className="mt-6 text-center">
            <button 
              type="button" 
              onClick={() => setAuthMode(authMode === 'signin' ? 'signup' : 'signin')}
              className="text-indigo-600 hover:text-indigo-800 text-sm font-medium transition-colors"
            >
              {authMode === 'signin' ? "Don't have an account? Sign up" : "Already have an account? Sign in"}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Helper for rendering SidebarNavItem
  const NavItem = ({ icon: Icon, label, id }) => {
    const active = view === id && !composing && !selectedEmail;
    return (
      <button 
        onClick={() => {
          setView(id);
          setComposing(false);
          setSelectedEmail(null);
        }}
        className={`w-full flex items-center space-x-3 px-4 py-3 rounded-lg transition-colors ${active ? 'bg-indigo-50 text-indigo-700' : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'}`}
      >
        <Icon className={`w-5 h-5 ${active ? 'text-indigo-600' : 'text-gray-400'}`} />
        <span className="font-medium">{label}</span>
      </button>
    );
  };

  return (
    <div className="min-h-screen bg-gray-50 flex text-gray-800 font-sans">
      {/* Sidebar - Hidden on mobile if viewing email or composing */}
      <div className={`w-64 bg-white border-r border-gray-200 flex flex-col transition-all duration-300 absolute md:relative z-10 h-screen ${((selectedEmail || composing) && 'hidden md:flex') || 'flex'} `}>
        <div className="p-4 border-b border-gray-200 flex items-center space-x-3">
          <div className="bg-indigo-600 p-1.5 rounded-lg">
            <Mail className="w-5 h-5 text-white" />
          </div>
          <span className="font-bold text-lg text-gray-900">MailApp</span>
        </div>
        
        <div className="p-4">
          <button 
            type="button"
            onClick={() => { setComposing(true); setSelectedEmail(null); }}
            className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-medium py-2.5 px-4 rounded-lg shadow-sm transition-colors flex items-center justify-center space-x-2"
          >
            <Edit className="w-4 h-4" />
            <span>Compose</span>
          </button>
        </div>

        <nav className="flex-1 px-2 space-y-1 overflow-y-auto">
          <NavItem icon={Inbox} label="Inbox" id="inbox" />
          <NavItem icon={Star} label="Starred" id="starred" />
          <NavItem icon={Send} label="Sent" id="sent" />
          <NavItem icon={Trash2} label="Trash" id="trash" />
        </nav>

        <div className="p-4 border-t border-gray-200 bg-gray-50">
          <div className="flex items-center space-x-3 mb-4">
            <div className="bg-indigo-100 p-2 rounded-full flex-shrink-0">
              <User className="w-5 h-5 text-indigo-600" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-gray-900 truncate">
                {user.user_metadata?.full_name || 'User'}
              </p>
              <p className="text-xs text-gray-500 truncate">{user.email}</p>
            </div>
          </div>
          <button 
            onClick={handleSignOut}
            className="w-full flex items-center justify-center space-x-2 px-4 py-2 text-sm text-gray-600 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors border border-gray-200 hover:border-red-200"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden relative">
        {composing ? (
          <div className="flex-1 bg-white flex flex-col">
            <div className="p-4 border-b border-gray-200 flex items-center bg-gray-50">
              <button 
                onClick={() => setComposing(false)}
                className="p-2 mr-3 rounded-full hover:bg-gray-200 text-gray-500 transition-colors"
                title="Back"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
              <h2 className="text-lg font-semibold text-gray-800">New Message</h2>
            </div>
            <form onSubmit={sendEmail} className="flex-1 flex flex-col p-6 space-y-4 overflow-y-auto">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">To</label>
                <input 
                  type="email" 
                  required
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-all"
                  placeholder="recipient@example.com"
                  value={composeData.to}
                  onChange={e => setComposeData({...composeData, to: e.target.value})}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Subject</label>
                <input 
                  type="text" 
                  required
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-all"
                  placeholder="Subject"
                  value={composeData.subject}
                  onChange={e => setComposeData({...composeData, subject: e.target.value})}
                />
              </div>
              <div className="flex-1 flex flex-col">
                <label className="block text-sm font-medium text-gray-700 mb-1">Message</label>
                <textarea 
                  required
                  className="w-full flex-1 p-4 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-all resize-none"
                  placeholder="Type your message here..."
                  value={composeData.body}
                  onChange={e => setComposeData({...composeData, body: e.target.value})}
                ></textarea>
              </div>
              <div className="flex justify-end space-x-3 pt-4 border-t border-gray-100">
                <button 
                  type="button"
                  onClick={() => setComposing(false)}
                  className="px-6 py-2 border border-gray-300 rounded-lg text-gray-700 font-medium hover:bg-gray-50 transition-colors"
                >
                  Cancel
                </button>
                <button 
                  type="submit"
                  disabled={sendLoading}
                  className="px-6 py-2 bg-indigo-600 rounded-lg text-white font-medium hover:bg-indigo-700 transition-colors flex items-center space-x-2 disabled:opacity-70"
                >
                  {sendLoading ? (
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                  ) : (
                    <>
                      <span>Send</span>
                      <Send className="w-4 h-4 ml-1" />
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        ) : (
          <div className="flex-1 flex bg-white overflow-hidden">
            {/* Email List - Hide on mobile when email is selected */}
            <div className={`w-full md:w-2/5 lg:w-1/3 border-r border-gray-200 flex flex-col bg-white ${selectedEmail !== null ? 'hidden md:flex' : 'flex'}`}>
              <div className="p-4 border-b border-gray-200 bg-gray-50">
                <div className="relative">
                  <Search className="w-5 h-5 absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" />
                  <input 
                    type="text" 
                    className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-all"
                    placeholder="Search emails..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                </div>
              </div>
              
              <div className="flex-1 overflow-y-auto">
                {loading ? (
                  <div className="flex justify-center p-8">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600"></div>
                  </div>
                ) : filteredEmails.length === 0 ? (
                  <div className="flex flex-col items-center justify-center p-12 text-center text-gray-500">
                    <Mail className="w-12 h-12 mb-4 text-gray-300" />
                    <p className="text-lg font-medium text-gray-600">No emails</p>
                    <p className="text-sm mt-1">{searchQuery ? "Try a different search term" : "Your list is empty"}</p>
                  </div>
                ) : (
                  <div className="divide-y divide-gray-100">
                    {filteredEmails.map(mail => {
                      const isUnread = !mail.is_read && mail.recipient_id === user.id;
                      const isSelected = selectedEmail?.id === mail.id;
                      const senderName = mail.sender?.full_name || mail.sender?.email;
                      const recipientName = mail.recipient?.full_name || mail.recipient?.email;
                      const displayPerson = view === 'sent' ? `To: ${recipientName}` : senderName;
                      
                      return (
                        <div 
                          key={mail.id}
                          onClick={() => openEmail(mail)}
                          className={`p-4 cursor-pointer hover:bg-gray-50 transition-colors group relative ${
                            isSelected ? 'bg-indigo-50 hover:bg-indigo-50' : 
                            isUnread ? 'bg-blue-50/50' : 'bg-white'
                          }`}
                        >
                          {isUnread && (
                            <div className="absolute left-0 top-0 bottom-0 w-1 bg-indigo-600"></div>
                          )}
                          <div className="flex justify-between items-baseline mb-1">
                            <h3 className={`text-sm truncate pr-2 ${isUnread ? 'font-bold text-gray-900' : 'font-medium text-gray-700'}`}>
                              {displayPerson}
                            </h3>
                            <span className={`text-xs flex-shrink-0 ${isUnread ? 'font-medium text-indigo-600' : 'text-gray-500'}`}>
                              {formatDate(mail.created_at)}
                            </span>
                          </div>
                          <div className="flex items-start justify-between">
                            <div className="min-w-0 flex-1 pr-4">
                              <p className={`text-sm mb-1 truncate ${isUnread ? 'font-semibold text-gray-800' : 'font-medium text-gray-800'}`}>
                                {mail.subject}
                              </p>
                              <p className="text-sm text-gray-500 truncate">
                                {mail.body}
                              </p>
                            </div>
                            <button 
                              onClick={(e) => toggleStar(mail.id, mail.is_starred, e)}
                              className="p-1 -mr-1 rounded-full text-gray-400 hover:text-yellow-400 focus:outline-none flex-shrink-0"
                            >
                              <Star className={`w-4 h-4 ${mail.is_starred ? 'fill-current text-yellow-400' : ''}`} />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Email Detail - Hidden on mobile if no email is selected */}
            <div className={`w-full md:w-3/5 lg:w-2/3 bg-white flex flex-col ${selectedEmail === null ? 'hidden md:flex' : 'flex'}`}>
              {selectedEmail ? (
                <>
                  <div className="p-4 border-b border-gray-200 flex items-center justify-between bg-white sticky top-0 z-10">
                    <div className="flex items-center">
                      <button 
                        onClick={() => setSelectedEmail(null)}
                        className="p-2 mr-2 rounded-full hover:bg-gray-100 text-gray-600 transition-colors md:hidden"
                      >
                        <ArrowLeft className="w-5 h-5" />
                      </button>
                    </div>
                    <div className="flex space-x-1">
                      <button 
                        onClick={() => toggleStar(selectedEmail.id, selectedEmail.is_starred)}
                        className="p-2 rounded-full hover:bg-gray-100 text-gray-600 transition-colors group"
                        title={selectedEmail.is_starred ? "Unstar" : "Star"}
                      >
                        <Star className={`w-5 h-5 ${selectedEmail.is_starred ? 'fill-current text-yellow-400' : 'group-hover:text-yellow-400'}`} />
                      </button>
                      <button 
                        onClick={() => { deleteEmail(selectedEmail.id); }}
                        className="p-2 rounded-full hover:bg-red-50 text-gray-600 hover:text-red-600 transition-colors"
                        title="Delete"
                      >
                        <Trash2 className="w-5 h-5" />
                      </button>
                    </div>
                  </div>
                  
                  <div className="flex-1 overflow-y-auto p-4 md:p-8">
                    <h1 className="text-2xl font-bold text-gray-900 mb-8 leading-tight">
                      {selectedEmail.subject}
                    </h1>
                    
                    <div className="flex items-center justify-between mb-8 pb-6 border-b border-gray-100">
                      <div className="flex items-center space-x-4">
                        <div className="bg-gradient-to-br from-indigo-100 to-indigo-200 text-indigo-700 w-12 h-12 rounded-full flex items-center justify-center font-bold text-xl shadow-inner uppercase flex-shrink-0">
                          {selectedEmail.sender?.full_name?.charAt(0) || selectedEmail.sender?.email?.charAt(0) || '?'}
                        </div>
                        <div className="min-w-0">
                          <p className="font-medium text-gray-900 text-lg truncate">
                            {selectedEmail.sender?.full_name || selectedEmail.sender?.email.split('@')[0]}
                          </p>
                          <div className="flex flex-col md:flex-row md:items-center text-sm text-gray-500 mt-0.5">
                            <div className="flex items-center">
                              <span>From: </span>
                              <span className="text-gray-700 ml-1 truncate">{selectedEmail.sender?.email}</span>
                            </div>
                            <span className="hidden md:inline mx-2">•</span>
                            <div className="flex items-center text-sm text-gray-500">
                              <span>To: </span>
                              <span className="text-gray-700 ml-1 truncate">{selectedEmail.recipient?.email}</span>
                            </div>
                          </div>
                        </div>
                      </div>
                      <div className="text-right text-sm text-gray-500 flex flex-col items-end flex-shrink-0 ml-4">
                        <div className="flex items-center text-gray-400 mb-1">
                          <Clock className="w-4 h-4 mr-1 hidden md:block" />
                          <span>{new Date(selectedEmail.created_at).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })}</span>
                        </div>
                        <span>{new Date(selectedEmail.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                      </div>
                    </div>
                    
                    <div className="prose max-w-none text-gray-800 whitespace-pre-wrap leading-relaxed">
                      {selectedEmail.body}
                    </div>
                  </div>
                </>
              ) : (
                <div className="flex-1 flex flex-col items-center justify-center text-gray-400 bg-gray-50/50 hidden md:flex">
                  <div className="bg-white p-6 rounded-full shadow-sm mb-4 border border-gray-100">
                    <Mail className="w-16 h-16 text-indigo-100" />
                  </div>
                  <p className="text-xl font-medium text-gray-500">Select an email to read</p>
                  <p className="text-sm mt-2">Choose a message from the list on the left</p>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
