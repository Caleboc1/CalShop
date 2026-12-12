"use client";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { Eye, EyeOff, Plus, Tags } from "lucide-react";

export default function AdminCategoriesPage() {
  const [categories, setCategories] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [newName, setNewName] = useState("");

  async function load() {
    setLoading(true);
    const cats = await fetch("/api/admin/categories").then(r => r.json());
    setCategories(Array.isArray(cats) ? cats : []);
    setLoading(false);
  }
  useEffect(() => { load(); }, []);

  async function toggleActive(id: string, current: boolean) {
    const res = await fetch("/api/admin/categories", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, isActive: !current }),
    });
    if (res.ok) {
      toast.success(current ? "Category hidden" : "Category visible");
      load();
    } else {
      toast.error("Could not update category");
    }
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    const name = newName.trim();
    if (!name) return;
    const slug = name.toLowerCase().replace(/\s+/g, "-").replace(/[^a-z0-9-]/g, "");
    const res = await fetch("/api/admin/categories", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, slug, sortOrder: categories.length }),
    });
    if (res.ok) {
      toast.success("Category added");
      setNewName("");
      setShowForm(false);
      load();
    } else {
      toast.error("Could not add category");
    }
  }

  const visible = categories.filter(c => c.isActive).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-gray-900">Categories ({categories.length})</h1>
          <p className="text-sm text-gray-500">{visible} visible in the shop, {categories.length - visible} hidden</p>
        </div>
        <button onClick={() => setShowForm(!showForm)} className="flex items-center gap-2 px-4 py-2 bg-green-600 hover:bg-green-500 text-white text-sm font-bold rounded-xl">
          <Plus className="w-4 h-4" /> Add Category
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleCreate} className="bg-white border border-gray-200 rounded-2xl p-5 flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex-1">
            <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1.5 block">Category Name</label>
            <input value={newName} onChange={e => setNewName(e.target.value)} placeholder="e.g. Instagram Accounts" required
              className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm text-gray-900 focus:outline-none focus:border-green-400" />
          </div>
          <button type="submit" className="px-5 py-2.5 bg-green-600 hover:bg-green-500 text-white text-sm font-bold rounded-xl">Create</button>
          <button type="button" onClick={() => setShowForm(false)} className="px-5 py-2.5 border border-gray-200 text-gray-500 text-sm rounded-xl hover:border-gray-300">Cancel</button>
        </form>
      )}

      <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden">
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50">
              <tr>{["Category", "Slug", "Products", "Status", ""].map(h => (
                <th key={h} className="text-left px-4 py-3 text-gray-400 text-xs font-medium uppercase tracking-wide">{h}</th>
              ))}</tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={5} className="px-4 py-10 text-center text-gray-400">Loading...</td></tr>
              ) : categories.length === 0 ? (
                <tr><td colSpan={5} className="px-4 py-10 text-center text-gray-400">No categories yet</td></tr>
              ) : categories.map((c: any) => (
                <tr key={c.id} className="border-t border-gray-100 hover:bg-gray-50">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <Tags className="w-4 h-4 text-gray-300" />
                      <span className="font-medium text-gray-900 text-sm">{c.name}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-gray-400 font-mono text-xs">{c.slug}</td>
                  <td className="px-4 py-3 text-gray-500 text-xs">{c._count?.products ?? 0}</td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${c.isActive ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-500"}`}>
                      {c.isActive ? "Visible" : "Hidden"}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button onClick={() => toggleActive(c.id, c.isActive)}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${c.isActive ? "text-gray-500 hover:bg-red-50 hover:text-red-600" : "text-green-600 hover:bg-green-50"}`}>
                      {c.isActive ? <><EyeOff className="w-3.5 h-3.5" /> Hide</> : <><Eye className="w-3.5 h-3.5" /> Show</>}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="divide-y divide-gray-100 md:hidden">
          {loading ? (
            <div className="px-4 py-10 text-center text-gray-400">Loading...</div>
          ) : categories.map((c: any) => (
            <div key={c.id} className="px-4 py-4">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="font-medium text-gray-900 text-sm truncate">{c.name}</div>
                  <div className="mt-1 text-xs text-gray-400">{c._count?.products ?? 0} products · {c.slug}</div>
                </div>
                <button onClick={() => toggleActive(c.id, c.isActive)}
                  className={`flex-shrink-0 inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold ${c.isActive ? "bg-gray-100 text-gray-600" : "bg-green-100 text-green-700"}`}>
                  {c.isActive ? <><EyeOff className="w-3.5 h-3.5" /> Hide</> : <><Eye className="w-3.5 h-3.5" /> Show</>}
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
