'use client'

import { useEffect, useState } from 'react'
import AppLayout from '@/components/layout/AppLayout'
import { createClient } from '@/lib/supabase/client'
import { Profile, LeaveBalance } from '@/types'
import { Users, Plus, Save } from 'lucide-react'

export default function AdminEmployeesPage() {
  const [profile, setProfile] = useState<Profile | null>(null)
  const [employees, setEmployees] = useState<Profile[]>([])
  const [balances, setBalances] = useState<Record<string, LeaveBalance>>({})
  const [showForm, setShowForm] = useState(false)
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [form, setForm] = useState({ full_name: '', email: '', password: '', position: '' })
  const [editBalance, setEditBalance] = useState<Record<string, { vacation_total: number; sick_total: number }>>({})
  const supabase = createClient()

  useEffect(() => { loadData() }, [])

  const loadData = async () => {
    setLoading(true)
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return
    const { data: p } = await supabase.from('profiles').select('*').eq('id', user.id).single()
    setProfile(p)

    const { data: emps } = await supabase.from('profiles').select('*').eq('role', 'employee').order('full_name')
    setEmployees(emps ?? [])

    if (emps && emps.length > 0) {
      const year = new Date().getFullYear()
      const { data: bals } = await supabase.from('leave_balances').select('*').in('user_id', emps.map(e => e.id)).eq('year', year)
      const balMap: Record<string, LeaveBalance> = {}
      bals?.forEach(b => { balMap[b.user_id] = b })
      setBalances(balMap)
    }
    setLoading(false)
  }

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    setSubmitting(true)

    const res = await fetch('/api/create-employee', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    })

    if (res.ok) {
      setForm({ full_name: '', email: '', password: '', position: '' })
      setShowForm(false)
      loadData()
    } else {
      const data = await res.json()
      alert(data.error || 'Ошибка создания сотрудника')
    }
    setSubmitting(false)
  }

  const saveBalance = async (userId: string) => {
    const edit = editBalance[userId]
    if (!edit) return
    const bal = balances[userId]
    if (bal) {
      await supabase.from('leave_balances').update({
        vacation_total: edit.vacation_total,
        sick_total: edit.sick_total,
        updated_at: new Date().toISOString(),
      }).eq('id', bal.id)
    }
    setEditBalance(prev => { const n = { ...prev }; delete n[userId]; return n })
    loadData()
  }

  if (loading || !profile) return <div className="flex items-center justify-center h-screen"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" /></div>

  return (
    <AppLayout profile={profile}>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold text-gray-900">Сотрудники</h1>
          <button onClick={() => setShowForm(!showForm)} className="btn-primary flex items-center gap-2">
            <Plus size={16} /> Добавить
          </button>
        </div>

        {showForm && (
          <div className="card">
            <h2 className="font-semibold mb-4">Новый сотрудник</h2>
            <form onSubmit={handleCreate} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="form-label">ФИО</label>
                  <input type="text" value={form.full_name} onChange={e => setForm({ ...form, full_name: e.target.value })} className="form-input" placeholder="Иванов Иван Иванович" required />
                </div>
                <div>
                  <label className="form-label">Должность</label>
                  <input type="text" value={form.position} onChange={e => setForm({ ...form, position: e.target.value })} className="form-input" placeholder="Разработчик" />
                </div>
                <div>
                  <label className="form-label">Email</label>
                  <input type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} className="form-input" required />
                </div>
                <div>
                  <label className="form-label">Пароль</label>
                  <input type="password" value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} className="form-input" required minLength={8} />
                </div>
              </div>
              <div className="flex gap-3">
                <button type="submit" disabled={submitting} className="btn-primary">{submitting ? 'Создание...' : 'Создать'}</button>
                <button type="button" onClick={() => setShowForm(false)} className="btn-secondary">Отмена</button>
              </div>
            </form>
          </div>
        )}

        {employees.length === 0 ? (
          <div className="card text-center py-10 text-gray-500">
            <Users size={40} className="mx-auto mb-2 text-gray-300" />
            <p>Сотрудников пока нет</p>
          </div>
        ) : (
          <div className="space-y-3">
            {employees.map((emp) => {
              const bal = balances[emp.id]
              const edit = editBalance[emp.id]
              return (
                <div key={emp.id} className="card">
                  <div className="flex flex-wrap items-start gap-4">
                    <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-full flex items-center justify-center text-white font-bold text-sm flex-shrink-0">
                      {emp.full_name.split(' ').map(n => n[0]).join('').slice(0, 2)}
                    </div>
                    <div className="flex-1">
                      <p className="font-semibold text-gray-900">{emp.full_name}</p>
                      <p className="text-sm text-gray-500">{emp.email}</p>
                      {emp.position && <p className="text-xs text-gray-400 mt-0.5">{emp.position}</p>}
                    </div>

                    {bal && (
                      <div className="flex items-center gap-4">
                        <div className="flex items-center gap-2 text-sm">
                          <span className="text-gray-500">Отпуск:</span>
                          <input
                            type="number"
                            value={edit?.vacation_total ?? bal.vacation_total}
                            onChange={e => setEditBalance(prev => ({ ...prev, [emp.id]: { vacation_total: parseInt(e.target.value), sick_total: prev[emp.id]?.sick_total ?? bal.sick_total } }))}
                            className="w-16 border border-gray-300 rounded px-2 py-1 text-center text-sm"
                            min="0"
                          />
                          <span className="text-gray-400">/ исп: {bal.vacation_used}</span>
                        </div>
                        <div className="flex items-center gap-2 text-sm">
                          <span className="text-gray-500">Больничный:</span>
                          <input
                            type="number"
                            value={edit?.sick_total ?? bal.sick_total}
                            onChange={e => setEditBalance(prev => ({ ...prev, [emp.id]: { sick_total: parseInt(e.target.value), vacation_total: prev[emp.id]?.vacation_total ?? bal.vacation_total } }))}
                            className="w-16 border border-gray-300 rounded px-2 py-1 text-center text-sm"
                            min="0"
                          />
                          <span className="text-gray-400">/ исп: {bal.sick_used}</span>
                        </div>
                        {edit && (
                          <button onClick={() => saveBalance(emp.id)} className="btn-primary flex items-center gap-1 py-1.5">
                            <Save size={14} /> Сохранить
                          </button>
                        )}
                      </div>
                    )}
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
