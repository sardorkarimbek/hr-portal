export interface Profile {
  id: string
  email: string
  full_name: string
  role: 'admin' | 'employee'
  department?: string
  position?: string
  avatar_url?: string
  created_at: string
}

export interface LeaveBalance {
  id: string
  user_id: string
  year: number
  vacation_total: number
  vacation_used: number
  sick_total: number
  sick_used: number
}

export interface LeaveRequest {
  id: string
  user_id: string
  type: 'vacation' | 'sick'
  start_date: string
  end_date: string
  days_count: number
  status: 'pending' | 'approved' | 'rejected'
  note?: string
  admin_note?: string
  created_at: string
  profiles?: Profile
}

export interface MonthlyGoal {
  id: string
  user_id: string
  created_by: string
  title: string
  description?: string
  month: number
  year: number
  is_done: boolean
  done_at?: string
  created_at: string
  profiles?: Profile
}

export interface TransportExpense {
  id: string
  user_id: string
  description: string
  amount: number
  currency: string
  project: string
  expense_date: string
  status: 'submitted' | 'approved' | 'rejected'
  admin_note?: string
  created_at: string
  profiles?: Profile
}

export interface Project {
  id: string
  name: string
  is_active: boolean
}
