import { createClient } from '@supabase/supabase-js'

const supabaseUrl = 'https://llcpdhtwaeyvhrxenisr.supabase.co'
const supabaseKey = 'sb_publishable_RxgQPEVi9N_Ozn2v54cBtA_5N-MULMJ'

export const supabase = createClient(supabaseUrl, supabaseKey)