import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import AppLayout from '@/components/layout/AppLayout'
import { Calendar, Target, Car, Clock } from 'lucide-react'
import { format } from 'date-fns'
import { ru } from 'date-fns/locale'

export default async function DashboardPage() {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login')

  const { data: profile } = await supabase.from('profiles').select('*').eq('id', user.id).single()
  if (!profile) redirect('/auth/login')

  const year = new Date().getFullYear()
  const month = new Date().getMonth() + 1

  const [{ data: balance }, { data: pendingRequests }, { data: goals }, { data: expenses }] = await Promise.all([
    supabase.from('leave_balances').select('*').eq('user_id', user.id).eq('year', year).single(),
    supabase.from('leave_requests').select('*').eq('user_id', user.id).eq('status', 'pending').order('created_at', { ascending: false }),
    supabase.from('monthly_goals').select('*').eq('user_id', user.id).eq('month', month).eq('year', year),
    supabase.from('transport_expenses').select('*').eq('user_id', user.id).eq('status', 'submitted').order('created_at', { ascending: false }).limit(5),
  ])

  const vacationLeft = balance ? balance.vacation_total - balance.vacation_used : 21
  const sickLeft = balance ? balance.sick_total - balance.sick_used : 10
  const doneGoals = goals?.filter(g => g.is_done).length ?? 0
  const totalGoals = goals?.length ?? 0

  const stats = [
    { label: 'Дней отпуска осталось', value: vacationLeft, icon: Calendar, color: 'bg-blue-500', light: 'bg-blue-50 text-blue-700' },
    { label: 'Дней больничного осталось', value: sickLeft, icon: Clock, color: 'bg-green-500', light: 'bg-green-50 text-green-700' },
    { label: 'Целей выполнено', value: `${doneGoals}/${totalGoals}`, icon: Target, color: 'bg-purple-500', light: 'bg-purple-50 text-purple-700' },
    { label: 'Расходов на проверке', value: expenses?.length ?? 0, icon: Car, color: 'bg-orange-500', light: 'bg-orange-50 text-orange-700' },
  ]

  return (
    <AppLayout profile={profile}>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            Добро пожаловать, {profile.full_name.split(' ')[0]}! 👋
          </h1>
          <p className="text-gray-500 mt-1">{format(new Date(), 'd MMMM yyyy', { locale: ru })}</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {stats.map(({ label, value, icon: Icon, color, light }) => (
            <div key={label} className="card">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-sm text-gray-500">{label}</p>
                  <p className="text-3xl font-bold text-gray-900 mt-1">{value}</p>
                </div>
                <div className={`${light} p-3 rounded-xl`}>
                  <Icon size={20} />
                </div>
              </div>
            </div>
          ))}
        </div>

        {pendingRequests && pendingRequests.length > 0 && (
          <div className="card">
            <h2 className="font-semibold text-gray-900 mb-4">Ожидающие запросы</h2>
            <div className="space-y-3">
              {pendingRequests.map((req) => (
                <div key={req.id} className="flex items-center justify-between p-3 bg-yellow-50 rounded-lg border border-yellow-100">
                  <div>
                    <span className="font-medium text-sm">{req.type === 'vacation' ? 'Отпуск' : 'Больничный'}</span>
                    <span className="text-gray-500 text-sm ml-2">{req.start_date} — {req.end_date}</span>
                  </div>
                  <span className="badge-pending">На рассмотрении</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  )
}
