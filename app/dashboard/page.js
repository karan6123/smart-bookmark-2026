'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabaseClient'

export default function Dashboard() {
  const [bookmarks, setBookmarks] = useState([])
  const [title, setTitle] = useState('')
  const [url, setUrl] = useState('')
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const router = useRouter()

  useEffect(() => {
    checkUser()
    const { data: listener } = supabase.auth.onAuthStateChange(
      (event, session) => {
        if (!session?.user) {
          router.push('/')
        } else {
          setUser(session.user)
          fetchBookmarks(session.user.id)
          subscribeRealtime(session.user.id)
        }
      }
    )
    return () => listener.subscription.unsubscribe()
  }, [])

  const checkUser = async () => {
    const { data: { session } } = await supabase.auth.getSession()
    if (!session?.user) {
      router.push('/')
    } else {
      setUser(session.user)
      fetchBookmarks(session.user.id)
      subscribeRealtime(session.user.id)
    }
    setLoading(false)
  }

  const fetchBookmarks = async (userId) => {
    const { data } = await supabase
      .from('bookmarks')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })

    setBookmarks(data || [])
  }

  const addBookmark = async () => {
    if (!title || !url || !user) return

    await supabase.from('bookmarks').insert({
      title,
      url,
      user_id: user.id
    })

    setTitle('')
    setUrl('')
  }

  const deleteBookmark = async (id) => {
    await supabase.from('bookmarks').delete().eq('id', id)
  }

  const subscribeRealtime = (userId) => {
    supabase
      .channel('bookmarks-channel')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'bookmarks',
          filter: `user_id=eq.${userId}`
        },
        () => fetchBookmarks(userId)
      )
      .subscribe()
  }

  if (loading) return <div className="p-6 text-center">Loading...</div>

  return (
    <div className="p-6 max-w-2xl mx-auto">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold">Bookmarks</h1>
        <button
          onClick={async () => {
            await supabase.auth.signOut()
            router.push('/')
          }}
          className="bg-red-500 text-white px-4 py-2 rounded"
        >
          Logout
        </button>
      </div>

      {/* Add Bookmark Form */}
      <div className="flex gap-2 mb-6">
        <input
          placeholder="Title"
          className="border p-2 flex-1"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
        <input
          placeholder="URL"
          className="border p-2 flex-1"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
        />
        <button
          onClick={addBookmark}
          className="bg-black text-white px-4 rounded"
        >
          Add
        </button>
      </div>

      {/* List Bookmarks */}
      {bookmarks.length === 0 ? (
        <p className="text-gray-500">No bookmarks added yet.</p>
      ) : (
        bookmarks.map((b) => (
          <div
            key={b.id}
            className="flex justify-between items-center border p-2 mb-2 rounded"
          >
            <a href={b.url} target="_blank" className="text-blue-600">
              {b.title}
            </a>
            <button
              onClick={() => deleteBookmark(b.id)}
              className="text-red-500 px-2 py-1 border border-red-500 rounded hover:bg-red-500 hover:text-white transition"
            >
              Delete
            </button>
          </div>
        ))
      )}
    </div>
  )
}
