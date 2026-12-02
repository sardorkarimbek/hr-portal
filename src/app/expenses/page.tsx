'use client'

import { useEffect, useState } from 'react'
import AppLayout from '@/components/layout/AppLayout'
import { createClient } from '@/lib/supabase/client'
import { Profile, TransportExpense, Project } from '@/types'
import { Car, Plus } from 'lucide-react'

export default function ExpensesPage() {
  const [profile, setProfile] = useState<Profile | null>(null)
  const [expenses, setExpenses] = useState<TransportExpense[]>([])
  const [projects, setProjects] = useState<Project[]>([])
  const [showForm, setShowForm] = useState(false)
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [form, setForm] = useState({ description: '', amount: '', project: '', expense_date: new Date().toISOString().split('T')[0] })
  const supabase = createClient()

  useEffect(() => { loadData() }, [])

  const loadData = async () => {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return
    const [{ data: p }, { data: e }, { data: pr }] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', user.id).single(),
      supabase.from('transport_expenses').select('*').eq('user_id', user.id).order('expense_date', { ascending: false }),
      supabase.from('projects').select('*').eq('is_active', true).order('name'),
    ])
    setProfile(p)
    setExpenses(e ?? [])
    setProjects(pr ?? [])
    setLoading(false)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSubmitting(true)
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return

    const { error } = await supabase.from('transport_expenses').insert({
      user_id: user.id,
      description: form.description,
      amount: parseFloat(form.amount),
      currency: 'UZS',
      project: form.project,
      expense_date: form.expense_date,
    })

    if (!error) {
      setForm({ description: '', amount: '', project: '', expense_date: new Date().toISOString().split('T')[0] })
      setShowForm(false)
      loadData()
    }
    setSubmitting(false)
  }

  const total = expenses.reduce((sum, e) => sum + e.amount, 0)
  const approved = expenses.filter(e => e.status === 'approved').reduce((sum, e) => sum + e.amount, 0)

  if (loading || !profile) return <div className="flex items-center justify-center h-screen"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" /></div>

  const statusClass = (s: string) => ({ submitted: 'badge-submitted', approved: 'badge-approved', rejected: 'badge-rejected' }[s] || 'badge-submitted')
  const statusLabel = (s: string) => ({ submitted: 'На проверке', approved: 'Одобрено', rejected: 'Отклонено' }[s] || s)

  return (
    <AppLayout profile={profile}>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold text-gray-900">Транспортные расходы</h1>
          <button onClick={() => setShowForm(!showForm)} className="btn-primary flex items-center gap-2">
            <Plus size={16} />
            Добавить
          </button>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="card">
            <p className="text-sm text-gray-500">Всего подано</p>
            <p className="text-2xl font-bold text-gray-900 mt-1">{total.toLocaleString('ru-RU')} UZS</p>
          </div>
          <div className="card">
            <p className="text-sm text-gray-500">Одобрено</p>
            <p className="text-2xl font-bold text-green-600 mt-1">{approved.toLocaleString('ru-RU')} UZS</p>
          </div>
        </div>

        {showForm && (
          <div className="card">
            <h2 className="font-semibold text-gray-900 mb-4">Новый расход</h2>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="form-label">Описание</label>
                <input type="text" value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} className="form-input" placeholder="Такси до офиса клиента" required />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="form-label">Сумма (UZS)</label>
                  <input type="number" value={form.amount} onChange={e => setForm({ ...form, amount: e.target.value })} className="form-input" placeholder="50000" required min="0" />
                </div>
                <div>
                  <label className="form-label">Дата</label>
                  <input type="date" value={form.expense_date} onChange={e => setForm({ ...form, expense_date: e.target.value })} className="form-input" required />
                </div>
              </div>
              <div>
                <label className="form-label">Проект</label>
                <select value={form.project} onChange={e => setForm({ ...form, project: e.target.value })} className="form-input" required>
                  <option value="">Выберите проект</option>
                  {projects.map(p => <option key={p.id} value={p.name}>{p.name}</option>)}
                </select>
              </div>
              <div className="flex gap-3">
                <button type="submit" disabled={submitting} className="btn-primary">{submitting ? 'Отправка...' : 'Добавить'}</button>
                <button type="button" onClick={() => setShowForm(false)} className="btn-secondary">Отмена</button>
              </div>
            </form>
          </div>
        )}

        <div className="card">
          <h2 className="font-semibold text-gray-900 mb-4">История расходов</h2>
          {expenses.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              <Car size={40} className="mx-auto mb-2 text-gray-300" />
              <p>Расходов пока нет</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-100">
                    <th className="text-left py-3 px-2 text-gray-500 font-medium">Дата</th>
                    <th className="text-left py-3 px-2 text-gray-500 font-medium">Описание</th>
                    <th className="text-left py-3 px-2 text-gray-500 font-medium">Проект</th>
                    <th className="text-right py-3 px-2 text-gray-500 font-medium">Сумма</th>
                    <th className="text-center py-3 px-2 text-gray-500 font-medium">Статус</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {expenses.map((exp) => (
                    <tr key={exp.id} className="hover:bg-gray-50">
                      <td className="py-3 px-2 text-gray-500">{exp.expense_date}</td>
                      <td className="py-3 px-2 font-medium">{exp.description}</td>
                      <td className="py-3 px-2 text-gray-500">{exp.project}</td>
                      <td className="py-3 px-2 text-right font-mono">{exp.amount.toLocaleString('ru-RU')}</td>
                      <td className="py-3 px-2 text-center"><span className={statusClass(exp.status)}>{statusLabel(exp.status)}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </AppLayout>
  )
}
