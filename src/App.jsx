import { useEffect, useState } from 'react'
import { supabase } from './supabase'

function App() {
  const [view, setView] = useState('customer') // customer or admin
  const [restaurant, setRestaurant] = useState(null)
  const [categories, setCategories] = useState([])
  const [items, setItems] = useState([])
  const [cart, setCart] = useState([])
  const [search, setSearch] = useState('')
  const [vegOnly, setVegOnly] = useState(false)
  const [showCart, setShowCart] = useState(false)
  const [customer, setCustomer] = useState({ name: '', phone: '', address: '' })
  const [orderPlaced, setOrderPlaced] = useState(false)
  const [loading, setLoading] = useState(true)
  const [orders, setOrders] = useState([])

  useEffect(() => {
    async function load() {
      const { data: rest } = await supabase.from('restaurants').select('*').eq('slug', 'royal-park').single()
      setRestaurant(rest)
      if (rest) {
        const { data: cats } = await supabase.from('categories').select('*').eq('restaurant_id', rest.id).order('sort_order')
        setCategories(cats || [])
        const { data: menu } = await supabase.from('menu_items').select('*').eq('restaurant_id', rest.id).order('id')
        setItems(menu || [])
        loadOrders(rest.id)
      }
      setLoading(false)
    }
    load()
  }, [])

  const loadOrders = async (restId) => {
    const { data } = await supabase.from('orders').select('*').eq('restaurant_id', restId).order('id', { ascending: false })
    setOrders(data || [])
  }

  const updateOrderStatus = async (orderId, newStatus) => {
    await supabase.from('orders').update({ status: newStatus }).eq('id', orderId)
    if (restaurant) loadOrders(restaurant.id)
  }

  const addToCart = (item) => {
    const found = cart.find(c => c.id === item.id)
    if (found) setCart(cart.map(c => c.id === item.id ? { ...c, qty: c.qty + 1 } : c))
    else setCart([...cart, { ...item, qty: 1 }])
  }
  const removeFromCart = (id) => {
    const found = cart.find(c => c.id === id)
    if (found.qty === 1) setCart(cart.filter(c => c.id !== id))
    else setCart(cart.map(c => c.id === id ? { ...c, qty: c.qty - 1 } : c))
  }

  const total = cart.reduce((s, c) => s + c.price * c.qty, 0)
  const totalQty = cart.reduce((s, c) => s + c.qty, 0)

  const placeOrder = async () => {
    if (!customer.name || !customer.phone) { alert('Please enter Name and Phone'); return }
    if (cart.length === 0) { alert('Cart is empty'); return }
    const { error } = await supabase.from('orders').insert([{
      restaurant_id: restaurant.id,
      customer_name: customer.name,
      customer_phone: customer.phone,
      customer_address: customer.address,
      items: cart,
      total_amount: total,
      order_type: 'delivery',
      status: 'pending',
      payment_method: 'COD'
    }])
    if (error) alert('Error: ' + error.message)
    else { setOrderPlaced(true); setCart([]); setShowCart(false); if (restaurant) loadOrders(restaurant.id) }
  }

  if (loading) return <div style={{ textAlign: 'center', padding: '100px', fontFamily: 'Arial', color: '#111' }}><h2>Loading Royal Park...</h2></div>
  if (!restaurant) return <div style={{ textAlign: 'center', padding: '100px', color: '#111' }}>Restaurant not found</div>

  // ===== ADMIN VIEW =====
  if (view === 'admin') {
    return (
      <div style={{ background: '#FFF7ED', minHeight: '100vh', fontFamily: 'Arial', color: '#111' }}>
        <div style={{ background: 'white', boxShadow: '0 2px 10px rgba(0,0,0,0.08)' }}>
          <div style={{ maxWidth: '1000px', margin: '0 auto', padding: '14px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
            <div style={{ fontSize: '22px', fontWeight: '800' }}><span style={{ color: '#EA580C' }}>H2H</span> <span style={{ fontSize: '13px', color: '#666' }}>Admin • Royal Park</span></div>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button onClick={() => setView('customer')} style={{ padding: '10px 16px', borderRadius: '999px', border: '1px solid #ddd', background: 'white', color: '#111', cursor: 'pointer' }}>👤 Customer View</button>
              <button onClick={() => setView('admin')} style={{ padding: '10px 16px', borderRadius: '999px', border: 'none', background: '#111', color: 'white', cursor: 'pointer', fontWeight: '700' }}>🍽️ Admin View</button>
              <button onClick={() => loadOrders(restaurant.id)} style={{ padding: '10px 16px', borderRadius: '999px', border: 'none', background: '#EA580C', color: 'white', cursor: 'pointer', fontWeight: '700' }}>🔄 Refresh</button>
            </div>
          </div>
        </div>
        <div style={{ maxWidth: '1000px', margin: '0 auto', padding: '20px' }}>
          <h1 style={{ color: '#111' }}>📦 Orders - Royal Park</h1>
          <p style={{ color: '#666' }}>Total Orders: {orders.length} | Pending: {orders.filter(o => o.status === 'pending').length}</p>
          {orders.length === 0 && <div style={{ background: 'white', padding: '30px', borderRadius: '12px', textAlign: 'center', color: '#111' }}>No orders yet. Place an order from Customer View first.</div>}
          {orders.map(o => (
            <div key={o.id} style={{ background: 'white', borderRadius: '12px', padding: '20px', margin: '12px 0', boxShadow: '0 1px 6px rgba(0,0,0,0.05)', borderLeft: `6px solid ${o.status === 'pending' ? '#f59e0b' : o.status === 'accepted' ? '#16a34a' : o.status === 'cancelled' ? '#ef4444' : '#EA580C'}` }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' }}>
                <b style={{ fontSize: '18px', color: '#111' }}>Order #{o.id} • {o.customer_name}</b>
                <span style={{ background: '#FFF7ED', padding: '6px 12px', borderRadius: '999px', fontWeight: '700', color: '#111', textTransform: 'uppercase', fontSize: '13px' }}>{o.status}</span>
              </div>
              <p style={{ color: '#666', margin: '8px 0' }}>📞 {o.customer_phone} • 📍 {o.customer_address || 'No address'} • 💰 ₹{o.total_amount} • {o.payment_method} • {new Date(o.created_at).toLocaleString('en-IN')}</p>
              <div style={{ background: '#FFF7ED', padding: '12px', borderRadius: '8px', color: '#111' }}>
                {Array.isArray(o.items) ? o.items.map((it, idx) => <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0' }}><span>{it.is_veg ? '🟢' : '🔴'} {it.name} x {it.qty}</span><span>₹{it.price * it.qty}</span></div>) : <span>{JSON.stringify(o.items)}</span>}
              </div>
              <div style={{ display: 'flex', gap: '8px', marginTop: '14px', flexWrap: 'wrap' }}>
                {o.status === 'pending' && <>
                  <button onClick={() => updateOrderStatus(o.id, 'accepted')} style={{ background: '#16a34a', color: 'white', border: 'none', padding: '10px 18px', borderRadius: '8px', cursor: 'pointer', fontWeight: '700' }}>✅ Accept Order</button>
                  <button onClick={() => updateOrderStatus(o.id, 'cancelled')} style={{ background: '#ef4444', color: 'white', border: 'none', padding: '10px 18px', borderRadius: '8px', cursor: 'pointer', fontWeight: '700' }}>❌ Reject</button>
                </>}
                {o.status === 'accepted' && <>
                  <button onClick={() => updateOrderStatus(o.id, 'preparing')} style={{ background: '#EA580C', color: 'white', border: 'none', padding: '10px 18px', borderRadius: '8px', cursor: 'pointer', fontWeight: '700' }}>👨‍🍳 Preparing</button>
                </>}
                {o.status === 'preparing' && <>
                  <button onClick={() => updateOrderStatus(o.id, 'ready')} style={{ background: '#2563eb', color: 'white', border: 'none', padding: '10px 18px', borderRadius: '8px', cursor: 'pointer', fontWeight: '700' }}>🍽️ Ready</button>
                </>}
                {o.status === 'ready' && <>
                  <button onClick={() => updateOrderStatus(o.id, 'out_for_delivery')} style={{ background: '#7c3aed', color: 'white', border: 'none', padding: '10px 18px', borderRadius: '8px', cursor: 'pointer', fontWeight: '700' }}>🛵 Out for Delivery</button>
                </>}
                {o.status === 'out_for_delivery' && <>
                  <button onClick={() => updateOrderStatus(o.id, 'delivered')} style={{ background: '#16a34a', color: 'white', border: 'none', padding: '10px 18px', borderRadius: '8px', cursor: 'pointer', fontWeight: '700' }}>✅ Delivered</button>
                </>}
              </div>
            </div>
          ))}
        </div>
      </div>
    )
  }

  // ===== CUSTOMER VIEW =====
  if (orderPlaced) return (
    <div style={{ maxWidth: '500px', margin: '80px auto', textAlign: 'center', fontFamily: 'Arial', background: 'white', padding: '40px', borderRadius: '16px', boxShadow: '0 4px 20px rgba(0,0,0,0.1)', color: '#111' }}>
      <div style={{ fontSize: '60px' }}>✅</div>
      <h1 style={{ color: '#16a34a' }}>Order Placed!</h1>
      <p>Thank you {customer.name}. Royal Park received your order.</p>
      <p>⏱️ It will take minimum <b>20 minutes</b> to serve you better.</p>
      <p style={{ color: '#666', fontSize: '13px' }}>All rates inclusive of 5% GST • Order once placed will not be cancelled</p>
      <button onClick={() => setOrderPlaced(false)} style={{ background: '#EA580C', color: 'white', border: 'none', padding: '12px 24px', borderRadius: '8px', cursor: 'pointer', marginTop: '10px' }}>Order More →</button>
      <br /><br />
      <button onClick={() => setView('admin')} style={{ background: '#111', color: 'white', border: 'none', padding: '12px 24px', borderRadius: '8px', cursor: 'pointer' }}>Go to Admin to Accept Order →</button>
    </div>
  )

  const filteredItems = (catId) => items.filter(i => i.category_id === catId && (!vegOnly || i.is_veg) && i.name.toLowerCase().includes(search.toLowerCase()))

  return (
    <div style={{ background: '#FFF7ED', minHeight: '100vh', fontFamily: 'Arial, sans-serif', color: '#111' }}>
      <div style={{ background: 'white', boxShadow: '0 2px 10px rgba(0,0,0,0.08)' }}>
        <div style={{ maxWidth: '1000px', margin: '0 auto', padding: '14px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
          <div style={{ fontSize: '22px', fontWeight: '800' }}><span style={{ color: '#EA580C' }}>H2H</span> <span style={{ fontSize: '13px', color: '#666', fontWeight: '400' }}>x Dronam</span></div>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button onClick={() => setView('admin')} style={{ padding: '10px 16px', borderRadius: '999px', border: '1px solid #ddd', background: 'white', color: '#111', cursor: 'pointer' }}>🍽️ Admin View</button>
            <button onClick={() => setShowCart(!showCart)} style={{ background: '#EA580C', color: 'white', border: 'none', padding: '10px 18px', borderRadius: '999px', cursor: 'pointer', fontWeight: '700' }}>🛒 Cart • {totalQty} • ₹{total}</button>
          </div>
        </div>
      </div>

      <div style={{ maxWidth: '1000px', margin: '0 auto', padding: '20px' }}>
        <div style={{ background: 'white', borderRadius: '16px', padding: '24px', boxShadow: '0 2px 12px rgba(0,0,0,0.06)', display: 'flex', gap: '20px', flexWrap: 'wrap' }}>
          <div style={{ width: '80px', height: '80px', background: '#EA580C', borderRadius: '16px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '36px' }}>👑</div>
          <div style={{ flex: 1 }}>
            <h1 style={{ margin: '0', fontSize: '28px', color: '#111' }}>{restaurant.name} <span style={{ background: '#16a34a', color: 'white', fontSize: '13px', padding: '4px 8px', borderRadius: '6px' }}>⭐ {restaurant.rating}</span></h1>
            <p style={{ color: '#666', margin: '6px 0' }}>{restaurant.cuisine}</p>
            <p style={{ color: '#666', margin: '4px 0', fontSize: '14px' }}>📍 {restaurant.address} • ⏱️ {restaurant.delivery_time} • 🚚 Delivery ₹{restaurant.delivery_fee} • <span style={{ color: '#16a34a', fontWeight: '700' }}>● Open Now</span></p>
            <p style={{ fontSize: '13px', color: '#EA580C', fontWeight: '700' }}>🏷️ {restaurant.listing_type.toUpperCase()} LISTING {restaurant.is_featured && '• ⭐ FEATURED'}</p>
          </div>
        </div>

        <div style={{ display: 'flex', gap: '10px', margin: '20px 0', flexWrap: 'wrap', position: 'sticky', top: '10px', zIndex: 9, background: '#FFF7ED', padding: '10px 0' }}>
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search Misal, Paneer, Biryani..." style={{ flex: 1, minWidth: '200px', padding: '12px 16px', borderRadius: '999px', border: '1px solid #ddd', outline: 'none', fontSize: '15px', background: 'white', color: '#111' }} />
          <button onClick={() => setVegOnly(!vegOnly)} style={{ padding: '12px 18px', borderRadius: '999px', border: vegOnly ? '2px solid #16a34a' : '1px solid #ddd', background: vegOnly ? '#dcfce7' : 'white', color: '#111', cursor: 'pointer', fontWeight: '700' }}>{vegOnly ? '✅ Veg Only' : '🟢 Veg Only'}</button>
        </div>

        {categories.map(cat => {
          const list = filteredItems(cat.id)
          if (list.length === 0) return null
          return (
            <div key={cat.id} style={{ marginBottom: '24px' }}>
              <h2 style={{ fontSize: '20px', borderLeft: '4px solid #EA580C', paddingLeft: '10px', color: '#111' }}>{cat.name} <span style={{ fontSize: '13px', color: '#999', fontWeight: '400' }}>({list.length} items)</span></h2>
              {list.map(item => {
                const inCart = cart.find(c => c.id === item.id)
                return (
                  <div key={item.id} style={{ background: 'white', borderRadius: '12px', padding: '16px', margin: '10px 0', display: 'flex', justifyContent: 'space-between', gap: '12px', boxShadow: '0 1px 6px rgba(0,0,0,0.05)' }}>
                    <div>
                      <div style={{ fontWeight: '700', fontSize: '16px', color: '#111' }}>{item.is_veg ? '🟢' : '🔴'} {item.name}</div>
                      <div style={{ color: '#EA580C', fontWeight: '800', marginTop: '6px' }}>₹{item.price} <span style={{ color: '#999', fontWeight: '400', fontSize: '12px' }}>incl. 5% GST</span></div>
                      <div style={{ color: '#888', fontSize: '13px', marginTop: '4px' }}>{item.is_available ? 'In Stock' : 'Out of Stock'}</div>
                    </div>
                    <div>
                      {inCart ? (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', background: '#FFF7ED', padding: '6px 10px', borderRadius: '999px', border: '1px solid #EA580C' }}>
                          <button onClick={() => removeFromCart(item.id)} style={{ border: 'none', background: 'white', width: '28px', height: '28px', borderRadius: '50%', cursor: 'pointer', fontWeight: '800', color: '#111' }}>−</button>
                          <b style={{ color: '#111' }}>{inCart.qty}</b>
                          <button onClick={() => addToCart(item)} style={{ border: 'none', background: '#EA580C', color: 'white', width: '28px', height: '28px', borderRadius: '50%', cursor: 'pointer', fontWeight: '800' }}>+</button>
                        </div>
                      ) : (
                        <button onClick={() => addToCart(item)} style={{ background: 'white', color: '#EA580C', border: '2px solid #EA580C', padding: '8px 20px', borderRadius: '999px', cursor: 'pointer', fontWeight: '800' }}>ADD +</button>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          )
        })}

        {showCart && (
          <div style={{ position: 'fixed', inset: '0', background: 'rgba(0,0,0,0.5)', zIndex: 100, display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }} onClick={() => setShowCart(false)}>
            <div onClick={e => e.stopPropagation()} style={{ background: 'white', width: '100%', maxWidth: '1000px', borderRadius: '20px 20px 0 0', padding: '20px', maxHeight: '85vh', overflowY: 'auto', color: '#111' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h3 style={{ margin: '0', color: '#111' }}>🛒 Your Cart - Royal Park</h3>
                <button onClick={() => setShowCart(false)} style={{ background: '#eee', border: 'none', width: '32px', height: '32px', borderRadius: '50%', cursor: 'pointer', fontSize: '16px', color: '#111' }}>✕</button>
              </div>
              {cart.length === 0 ? <p style={{ color: '#111' }}>Cart is empty. Add some items.</p> : <>
                {cart.map(c => <div key={c.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 0', borderBottom: '1px solid #eee', color: '#111' }}><span>{c.is_veg ? '🟢' : '🔴'} {c.name} x {c.qty}</span><b>₹{c.price * c.qty}</b></div>)}
                <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '12px', fontSize: '18px', color: '#111' }}><b>Total (incl. 5% GST)</b><b>₹{total}</b></div>
                <div style={{ display: 'grid', gap: '10px', marginTop: '14px' }}>
                  <input placeholder="Your Name *" value={customer.name} onChange={e => setCustomer({ ...customer, name: e.target.value })} style={{ padding: '12px', borderRadius: '8px', border: '1px solid #ddd', background: 'white', color: '#111' }} />
                  <input placeholder="Phone Number *" value={customer.phone} onChange={e => setCustomer({ ...customer, phone: e.target.value })} style={{ padding: '12px', borderRadius: '8px', border: '1px solid #ddd', background: 'white', color: '#111' }} />
                  <input placeholder="Delivery Address" value={customer.address} onChange={e => setCustomer({ ...customer, address: e.target.value })} style={{ padding: '12px', borderRadius: '8px', border: '1px solid #ddd', background: 'white', color: '#111' }} />
                  <button onClick={placeOrder} style={{ background: '#16a34a', color: 'white', border: 'none', padding: '16px', borderRadius: '10px', fontSize: '16px', fontWeight: '800', cursor: 'pointer' }}>Place Order • COD • ₹{total} →</button>
                  <p style={{ fontSize: '12px', color: '#888', textAlign: 'center', margin: '0' }}>Order once placed will not be cancelled • Minimum 20 mins to serve</p>
                </div>
              </>}
            </div>
          </div>
        )}
        <p style={{ textAlign: 'center', color: '#999', fontSize: '12px', marginTop: '30px' }}>H2H x Dronam • Made for Royal Park, Kolhapur • All rates inclusive of 5% GST</p>
      </div>
    </div>
  )
}

export default App