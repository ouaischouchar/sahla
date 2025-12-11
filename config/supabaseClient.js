
import { createClient } from '@supabase/supabase-js';
const SUPABASE_URL = 'https://bacjsemeiuaslyqdgcri.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJhY2pzZW1laXVhc2x5cWRnY3JpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjMyOTA2NTIsImV4cCI6MjA3ODg2NjY1Mn0.e7PYwGd0_kBZZiCnMWX5nehlzJzDh42mp-dG9sNP1UQ';
const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
export default supabase  
