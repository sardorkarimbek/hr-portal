'use client'

import { useEffect, useState } from 'react'
import AppLayout from '@/components/layout/AppLayout'
import { createClient } from '@/lib/supabase/client'
import { Profile, MonthlyGoal } from '@/types'
import { Target, Plus, CheckCircle2, Circle } from 'lucide-react'

const MONTHS = ['Январь','Февраль','Март','Апрель','Май','Июнь','Июль','Август','Сентябрь','Октябрь','Ноябрь','Декабрь']

export default function AdminTasksPage() {
  const [profile, setProfile] = useState<Profile | null>(null)
  const [employees, setEmployees] = useState<Profile[]>([])
  const [goals, setGoals] = useState<(MonthlyGoal & { profiles: Profile })[]>([])
  const [month, setMonth] = useState(new Date().getMonth() + 1)
  const [year] = useState(new Date().getFullYear())
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState({ user_id: '', title: '', description: '' })
  const supabase = createClient()

  useEffect(() => { loadData() }, [month])

  const loadData = async () => {
    setLoading(true)
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return
    const [{ data: p }, { data: emps }, { data: g }] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', user.id).single(),
      supabase.from('profiles').select('*').eq('role', 'employee').order('full_name'),
      supabase.from('monthly_goals').select('*, profiles(full_name)').eq('month', month).eq('year', year).order('created_at'),
    ])
    setProfile(p)
    setEmployees(emps ?? [])
    setGoals(g ?? [])
    setLoading(false)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return
    const { error } = await supabase.from('monthly_goals').insert({
      user_id: form.user_id,
      created_by: user.id,
      title: form.title,
      description: form.description || null,
      month,
      year,
    })
    if (!error) {
      setForm({ user_id: '', title: '', description: '' })
      setShowForm(false)
      loadData()
    }
  }

  const grouped = employees.map(emp => ({
    employee: emp,
    goals: goals.filter(g => g.user_id === emp.id),
  })).filter(g => g.goals.length > 0)

  if (loading || !profile) return <div className="flex items-center justify-center h-screen"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" /></div>

  return (
    <AppLayout profile={profile}>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold text-gray-900">Цели сотрудников</h1>
          <button onClick={() => setShowForm(!showForm)} className="btn-primary flex items-center gap-2">
            <Plus size={16} /> Добавить цель
          </button>
        </div>

        <div className="flex gap-2 overflow-x-auto pb-1">
          {MONTHS.map((m, i) => (
            <button key={i} onClick={() => setMonth(i + 1)} className={`px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap transition-colors ${month === i + 1 ? 'bg-blue-600 text-white' : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-50'}`}>{m}</button>
          ))}
        </div>

        {showForm && (
          <div className="card">
            <h2 className="font-semibold mb-4">Новая цель на {MONTHS[month - 1]}</h2>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="form-label">Сотрудник</label>
                <select value={form.user_id} onChange={e => setForm({ ...form, user_id: e.target.value })} className="form-input" required>
                  <option value="">Выберите сотрудника</option>
                  {employees.map(e => <option key={e.id} value={e.id}>{e.full_name}</option>)}
                </select>
              </div>
              <div>
                <label className="form-label">Цель</label>
                <input type="text" value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} className="form-input" placeholder="Завершить проект X" required />
              </div>
              <div>
                <label className="form-label">Описание (необязательно)</label>
                <textarea value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} className="form-input" rows={3} />
              </div>
              <div className="flex gap-3">
                <button type="submit" className="btn-primary">Добавить</button>
                <button type="button" onClick={() => setShowForm(false)} className="btn-secondary">Отмена</button>
              </div>
            </form>
          </div>
        )}

        {grouped.length === 0 ? (
          <div className="card text-center py-10 text-gray-500">
            <Target size={40} className="mx-auto mb-2 text-gray-300" />
            <p>Целей на {MONTHS[month - 1]} нет</p>
          </div>
        ) : (
          <div className="space-y-4">
            {grouped.map(({ employee, goals: empGoals }) => {
              const done = empGoals.filter(g => g.is_done).length
              return (
                <div key={employee.id} className="card">
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 bg-blue-100 rounded-full flex items-center justify-center text-blue-700 font-bold text-sm">
                        {employee.full_name.split(' ').map(n => n[0]).join('').slice(0, 2)}
                      </div>
                      <span className="font-semibold">{employee.full_name}</span>
                    </div>
                    <span className={`text-sm font-medium ${done === empGoals.length ? 'text-green-600' : 'text-gray-500'}`}>
                      {done}/{empGoals.length} выполнено
                    </span>
                  </div>
                  <div className="space-y-2">
                    {empGoals.map(g => (
                      <div key={g.id} className={`flex items-start gap-3 p-3 rounded-lg ${g.is_done ? 'bg-green-50' : 'bg-gray-50'}`}>
                        {g.is_done ? <CheckCircle2 size={18} className="text-green-500 mt-0.5" /> : <Circle size={18} className="text-gray-300 mt-0.5" />}
                        <div>
                          <p className={`text-sm font-medium ${g.is_done ? 'line-through text-gray-400' : 'text-gray-800'}`}>{g.title}</p>
                          {g.description && <p className="text-xs text-gray-500 mt-0.5">{g.description}</p>}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </AppLayout>
  )
}
