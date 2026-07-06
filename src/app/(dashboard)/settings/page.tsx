import { Settings } from "lucide-react"
export default function SettingsPage() {
  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Settings</h1>
        <p className="text-sm text-slate-500 mt-0.5">Platform configuration</p>
      </div>
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6 space-y-4">
        <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
          <div className="w-10 h-10 rounded-lg bg-blue-50 flex items-center justify-center">
            <Settings className="h-5 w-5 text-blue-600" />
          </div>
          <div>
            <p className="font-semibold text-slate-800">Impressive Exterminating</p>
            <p className="text-sm text-slate-500">1030 N. Mountain Ave #319, Ontario CA 91762</p>
          </div>
        </div>
        <div className="grid gap-3 text-sm">
          <div className="flex justify-between py-2 border-b border-slate-50">
            <span className="text-slate-500">Phone</span>
            <span className="font-medium text-slate-800">(951) 279-3100</span>
          </div>
          <div className="flex justify-between py-2 border-b border-slate-50">
            <span className="text-slate-500">Website</span>
            <span className="font-medium text-slate-800">impressiveexterminating.com</span>
          </div>
          <div className="flex justify-between py-2 border-b border-slate-50">
            <span className="text-slate-500">EPA</span>
            <span className="font-medium text-slate-800">NAT-F117372-1</span>
          </div>
          <div className="flex justify-between py-2">
            <span className="text-slate-500">Google Calendar</span>
            <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-yellow-100 text-yellow-700">Setup pending</span>
          </div>
        </div>
      </div>
    </div>
  )
}
