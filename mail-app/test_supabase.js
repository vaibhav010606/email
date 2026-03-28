import { createClient } from '@supabase/supabase-js';
const supabase = createClient('https://cbktojglxmcrlycyupaf.supabase.co', 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImNia3RvamdseG1jcmx5Y3l1cGFmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzQ2MDE2MjIsImV4cCI6MjA5MDE3NzYyMn0.9RV2AiUBHYGudyDPS0y4y2Yyq2bwSlsoFU2Ne60VAPE');

async function test() {
  const { data, error } = await supabase.from('profiles').select('*');
  console.log('PROFILES:', JSON.stringify(data, null, 2));
  console.log('ERROR:', error);
}

test();
