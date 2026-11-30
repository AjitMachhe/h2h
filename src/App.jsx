
import { useEffect, useState } from 'react'
import { supabase } from './supabase'

function App() {
  // ================= STATE =================

  const [view, setView] = useState('marketplace')

  const [allRestaurants, setAllRestaurants] = useState([])
  const [restaurant, setRestaurant] = useState(null)

  const [categories, setCategories] = useState([])
  const [items, setItems] = useState([])

  const [cart, setCart] = useState([])
  const [search, setSearch] = useState('')
  const [vegOnly, setVegOnly] = useState(false)
  const [showCart, setShowCart] = useState(false)

  const [customer, setCustomer] = useState({
    name: '',
    phone: '',
    address: ''
  })

  const [paymentMethod, setPaymentMethod] = useState('COD') // COD or UPI

  const [orderPlaced, setOrderPlaced] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [loading, setLoading] = useState(true)

  const [orders, setOrders] = useState([])

  // Marketplace filters
  const [marketSearch, setMarketSearch] = useState('')
  const [marketFilter, setMarketFilter] = useState('all')

  // ================= LOAD RESTAURANTS =================

  useEffect(() => {
    async function loadAll() {
      setLoading(true)

      const { data, error } = await supabase
        .from('restaurants')
        .select('*')
        .order('is_featured', { ascending: false })
        .order('rating', { ascending: false })

      if (error) {
        console.error('Restaurant loading error:', error)
        alert('Unable to load restaurants: ' + error.message)
      } else {
        setAllRestaurants(data || [])
      }

      setLoading(false)
    }

    loadAll()
  }, [])

  // ================= OPEN RESTAURANT =================

  const openRestaurant = async (rest) => {
    setLoading(true)

    setRestaurant(rest)
    setSearch('')
    setCart([])
    setVegOnly(false)
    setShowCart(false)
    setOrderPlaced(false)

    setCustomer({
      name: '',
      phone: '',
      address: ''
    })

    try {
      const { data: cats, error: catError } = await supabase
        .from('categories')
        .select('*')
        .eq('restaurant_id', rest.id)
        .order('sort_order')

      if (catError) throw catError

      const { data: menu, error: menuError } = await supabase
        .from('menu_items')
        .select('*')
        .eq('restaurant_id', rest.id)
        .order('id')

      if (menuError) throw menuError

      setCategories(cats || [])
      setItems(menu || [])

      await loadOrders(rest.id)

      setView('customer')
    } catch (error) {
      console.error('Restaurant loading error:', error)
      alert('Unable to load restaurant menu: ' + error.message)
    } finally {
      setLoading(false)
    }
  }

  // ================= LOAD ORDERS =================

  const loadOrders = async (restId) => {
    if (!restId) {
      setOrders([])
      return
    }

    const { data, error } = await supabase
      .from('orders')
      .select('*')
      .eq('restaurant_id', restId)
      .order('id', { ascending: false })

    if (error) {
      console.error('Order loading error:', error)
      alert('Unable to load orders: ' + error.message)
      return
    }

    setOrders(data || [])
  }

  // ================= UPDATE ORDER STATUS =================

  const updateOrderStatus = async (orderId, newStatus) => {
    const { error } = await supabase
      .from('orders')
      .update({ status: newStatus })
      .eq('id', orderId)

    if (error) {
      alert('Unable to update order: ' + error.message)
      return
    }

    if (restaurant) {
      await loadOrders(restaurant.id)
    }
  }

  // ================= CART FUNCTIONS =================

  const addToCart = (item) => {
    setCart(prev => {
      const found = prev.find(c => c.id === item.id)

      if (found) {
        return prev.map(c =>
          c.id === item.id
            ? { ...c, qty: c.qty + 1 }
            : c
        )
      }

      return [...prev, { ...item, qty: 1 }]
    })
  }

  const removeFromCart = (id) => {
    setCart(prev => {
      const found = prev.find(c => c.id === id)

      if (!found) return prev

      if (found.qty === 1) {
        return prev.filter(c => c.id !== id)
      }

      return prev.map(c =>
        c.id === id
          ? { ...c, qty: c.qty - 1 }
          : c
      )
    })
  }

  const total = cart.reduce(
    (sum, item) => sum + Number(item.price) * item.qty,
    0
  )

  const totalQty = cart.reduce(
    (sum, item) => sum + item.qty,
    0
  )

  // ================= PLACE ORDER =================

  const placeOrder = async () => {
    if (!customer.name.trim() || !customer.phone.trim()) {
      alert('Please enter Name and Phone')
      return
    }

    if (cart.length === 0) {
      alert('Cart is empty')
      return
    }

    if (submitting) return

    setSubmitting(true)

    try {
      const { error } = await supabase
        .from('orders')
        .insert([{
          restaurant_id: restaurant.id,
          customer_name: customer.name.trim(),
          customer_phone: customer.phone.trim(),
          customer_address: customer.address.trim(),
          items: cart,
          total_amount: total,
          order_type: 'delivery',
          status: 'pending',
          payment_method: paymentMethod
        }])

      if (error) throw error

      setOrderPlaced(true)
      setCart([])
      setShowCart(false)

      await loadOrders(restaurant.id)

    } catch (error) {
      console.error('Order placement error:', error)
      alert('Error placing order: ' + error.message)
    } finally {
      setSubmitting(false)
    }
  }

  // ================= LOADING SCREEN =================

  if (loading) {
    return (
      <div style={{
        textAlign: 'center',
        padding: '100px',
        fontFamily: 'Arial',
        color: '#111'
      }}>
        <h2>Loading...</h2>
      </div>
    )
  }

  // ==================================================
  // MARKETPLACE VIEW
  // ==================================================

  if (view === 'marketplace') {

    const filtered = allRestaurants.filter(r => {

      const searchText = marketSearch.toLowerCase().trim()

      const matchesSearch =
        (r.name || '').toLowerCase().includes(searchText) ||
        (r.cuisine || '').toLowerCase().includes(searchText) ||
        (r.area || '').toLowerCase().includes(searchText)

      if (!matchesSearch) return false

      if (marketFilter === 'veg') {
        return (
          r.is_veg === true ||
          (r.cuisine || '').toLowerCase().includes('pure veg') ||
          (r.name || '').toLowerCase().includes('veg')
        )
      }

      if (marketFilter === 'fast') {
        const num = parseInt(r.delivery_time) || 99
        return num <= 30
      }

      if (marketFilter === 'offers') {
        return r.delivery_fee === 0 || r.is_featured === true
      }

      return true
    })

    // Paid listings first, then featured, then rating
    const sorted = [...filtered].sort((a, b) => {

      if (a.listing_type === 'paid' && b.listing_type !== 'paid') {
        return -1
      }

      if (a.listing_type !== 'paid' && b.listing_type === 'paid') {
        return 1
      }

      if (a.is_featured && !b.is_featured) return -1
      if (!a.is_featured && b.is_featured) return 1

      return (Number(b.rating) || 0) - (Number(a.rating) || 0)
    })

    return (
      <div style={{
        background: '#FFF7ED',
        minHeight: '100vh',
        fontFamily: 'Arial',
        color: '#111'
      }}>

        <div style={{
          background: 'white',
          boxShadow: '0 2px 10px rgba(0,0,0,0.08)'
        }}>
          <div style={{
            maxWidth: '1000px',
            margin: '0 auto',
            padding: '14px 20px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center'
          }}>
            <div style={{ fontSize: '24px', fontWeight: '800' }}>
              <span style={{ color: '#EA580C' }}>Dronam</span>
              <span style={{
                fontSize: '13px',
                color: '#666',
                fontWeight: '400'
              }}>
                {' '}• Nearby Restaurants
              </span>
            </div>

            <button
              onClick={() => setView('admin')}
              style={{
                padding: '10px 16px',
                borderRadius: '999px',
                border: '1px solid #ddd',
                background: 'white',
                color: '#111',
                cursor: 'pointer'
              }}
            >
              🍽️ Admin
            </button>
          </div>
        </div>

        <div style={{
          maxWidth: '1000px',
          margin: '0 auto',
          padding: '20px'
        }}>

          <h1 style={{
            fontSize: '28px',
            margin: '10px 0 6px',
            color: '#111'
          }}>
            Hungry? Order from nearby restaurants 👇
          </h1>

          <p style={{ color: '#666', margin: '0 0 16px' }}>
            Kolhapur • Showing {sorted.length} restaurants near you
          </p>

          <input
            value={marketSearch}
            onChange={e => setMarketSearch(e.target.value)}
            placeholder="🔍 Search restaurant - Misal, Biryani, Paneer..."
            style={{
              width: '100%',
              boxSizing: 'border-box',
              padding: '14px 18px',
              borderRadius: '999px',
              border: '1px solid #ddd',
              outline: 'none',
              fontSize: '15px',
              background: 'white',
              color: '#111'
            }}
          />

          {/* MARKETPLACE FILTERS */}

          <div style={{
            display: 'flex',
            gap: '8px',
            margin: '14px 0',
            flexWrap: 'wrap'
          }}>

            <button
              onClick={() => setMarketFilter('all')}
              style={{
                background: marketFilter === 'all' ? '#111' : 'white',
                color: marketFilter === 'all' ? 'white' : '#111',
                padding: '8px 14px',
                borderRadius: '999px',
                fontSize: '13px',
                border: '1px solid #ddd',
                cursor: 'pointer',
                fontWeight: '700'
              }}
            >
              All • {sorted.length}
            </button>

            <button
              onClick={() => setMarketFilter('veg')}
              style={{
                background: marketFilter === 'veg' ? '#16a34a' : 'white',
                color: marketFilter === 'veg' ? 'white' : '#111',
                padding: '8px 14px',
                borderRadius: '999px',
                fontSize: '13px',
                border: '1px solid #ddd',
                cursor: 'pointer',
                fontWeight: '700'
              }}
            >
              🟢 Pure Veg
            </button>

            <button
              onClick={() => setMarketFilter('fast')}
              style={{
                background: marketFilter === 'fast' ? '#EA580C' : 'white',
                color: marketFilter === 'fast' ? 'white' : '#111',
                padding: '8px 14px',
                borderRadius: '999px',
                fontSize: '13px',
                border: '1px solid #ddd',
                cursor: 'pointer',
                fontWeight: '700'
              }}
            >
              ⚡ Fast Delivery
            </button>

            <button
              onClick={() => setMarketFilter('offers')}
              style={{
                background: marketFilter === 'offers' ? '#7c3aed' : 'white',
                color: marketFilter === 'offers' ? 'white' : '#111',
                padding: '8px 14px',
                borderRadius: '999px',
                fontSize: '13px',
                border: '1px solid #ddd',
                cursor: 'pointer',
                fontWeight: '700'
              }}
            >
              🏷️ Offers
            </button>

          </div>

          {/* RESTAURANT LIST */}

          {sorted.map(r => (
            <div
              key={r.id}
              onClick={() => openRestaurant(r)}
              style={{
                background: 'white',
                borderRadius: '16px',
                padding: '20px',
                margin: '12px 0',
                display: 'flex',
                gap: '16px',
                cursor: 'pointer',
                boxShadow: '0 2px 10px rgba(0,0,0,0.06)',
                border: r.listing_type === 'paid'
                  ? '2px solid #EA580C'
                  : '1px solid #eee'
              }}
            >

              <div style={{
                width: '70px',
                height: '70px',
                background: r.listing_type === 'paid' ? '#EA580C' : '#FFE4D6',
                borderRadius: '14px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '30px',
                flexShrink: 0
              }}>
                🍽️
              </div>

              <div style={{ flex: 1 }}>

                <div style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: '8px'
                }}>

                  <b style={{ fontSize: '19px', color: '#111' }}>
                    {r.name}

                    {r.is_featured && (
                      <span style={{
                        fontSize: '12px',
                        background: '#FEF3C7',
                        color: '#92400E',
                        padding: '3px 8px',
                        borderRadius: '999px',
                        marginLeft: '6px'
                      }}>
                        ⭐ FEATURED
                      </span>
                    )}
                  </b>

                  <span style={{
                    background: '#16a34a',
                    color: 'white',
                    fontSize: '13px',
                    padding: '4px 8px',
                    borderRadius: '6px',
                    height: 'fit-content'
                  }}>
                    ⭐ {r.rating}
                  </span>

                </div>

                <p style={{
                  color: '#666',
                  margin: '6px 0',
                  fontSize: '14px'
                }}>
                  {r.cuisine}
                </p>

                <p style={{
                  color: '#666',
                  margin: '4px 0',
                  fontSize: '13px'
                }}>
                  📍 {r.area} • ⏱️ {r.delivery_time} • 🚚 ₹{r.delivery_fee}
                  {Number(r.delivery_fee) === 0 && ' FREE'}
                </p>

                <p style={{ margin: '6px 0 0' }}>

                  <span style={{
                    fontSize: '12px',
                    fontWeight: '700',
                    padding: '4px 8px',
                    borderRadius: '999px',
                    background: r.listing_type === 'paid' ? '#EA580C' : '#E0E7FF',
                    color: r.listing_type === 'paid' ? 'white' : '#3730A3'
                  }}>
                    {r.listing_type === 'paid'
                      ? '💎 PAID LISTING • TOP'
                      : '🆓 FREE LISTING'}
                  </span>

                  <span style={{
                    fontSize: '13px',
                    color: '#EA580C',
                    fontWeight: '700',
                    marginLeft: '10px'
                  }}>
                    View Menu →
                  </span>

                </p>

              </div>
            </div>
          ))}

          {sorted.length === 0 && (
            <p style={{
              textAlign: 'center',
              color: '#666',
              padding: '30px'
            }}>
              No restaurants found. Try another search.
            </p>
          )}

          <p style={{
            textAlign: 'center',
            color: '#999',
            fontSize: '12px',
            marginTop: '30px'
          }}>
            Dronam • Powered by H2H • Restaurants: Free Listing ₹0 • Paid Listing ₹499/mo for TOP position
          </p>

        </div>
      </div>
    )
  }

  // ==================================================
  // ADMIN VIEW
  // ==================================================

  if (view === 'admin') {
    return (
      <div style={{
        background: '#FFF7ED',
        minHeight: '100vh',
        fontFamily: 'Arial',
        color: '#111'
      }}>

        <div style={{
          background: 'white',
          boxShadow: '0 2px 10px rgba(0,0,0,0.08)'
        }}>
          <div style={{
            maxWidth: '1000px',
            margin: '0 auto',
            padding: '14px 20px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '10px'
          }}>

            <div style={{ fontSize: '22px', fontWeight: '800' }}>
              <span style={{ color: '#EA580C' }}>H2H</span>
              <span style={{ fontSize: '13px', color: '#666' }}>
                {' '}Admin • {restaurant ? restaurant.name : 'All'}
              </span>
            </div>

            <div style={{ display: 'flex', gap: '8px' }}>

              <button
                onClick={() => setView('marketplace')}
                style={{
                  padding: '10px 16px',
                  borderRadius: '999px',
                  border: '1px solid #ddd',
                  background: 'white',
                  color: '#111',
                  cursor: 'pointer'
                }}
              >
                🏠 Dronam Home
              </button>

              <button
                onClick={() => restaurant && loadOrders(restaurant.id)}
                style={{
                  padding: '10px 16px',
                  borderRadius: '999px',
                  border: 'none',
                  background: '#EA580C',
                  color: 'white',
                  cursor: 'pointer',
                  fontWeight: '700'
                }}
              >
                🔄 Refresh
              </button>

            </div>
          </div>
        </div>

        <div style={{
          maxWidth: '1000px',
          margin: '0 auto',
          padding: '20px'
        }}>

          <h1 style={{ color: '#111' }}>
            📦 Orders {restaurant && `- ${restaurant.name}`}
          </h1>

          <p style={{ color: '#666' }}>
            {restaurant
              ? `Total orders: ${orders.length}`
              : 'Select a restaurant from Dronam to see its orders.'}
          </p>

          {!restaurant && (
            <div style={{
              background: 'white',
              padding: '30px',
              borderRadius: '12px',
              textAlign: 'center',
              color: '#111'
            }}>
              Go to Dronam → Open a restaurant → Admin to view its orders.
            </div>
          )}

          {restaurant && orders.length === 0 && (
            <div style={{
              background: 'white',
              padding: '30px',
              borderRadius: '12px',
              textAlign: 'center',
              color: '#111'
            }}>
              No orders yet.
            </div>
          )}

          {orders.map(o => (

            <div
              key={o.id}
              style={{
                background: 'white',
                borderRadius: '12px',
                padding: '20px',
                margin: '12px 0',
                boxShadow: '0 1px 6px rgba(0,0,0,0.05)',
                borderLeft: `6px solid ${
                  o.status === 'pending' ? '#f59e0b'
                  : o.status === 'accepted' ? '#16a34a'
                  : o.status === 'cancelled' ? '#ef4444'
                  : '#EA580C'
                }`
              }}
            >

              <div style={{
                display: 'flex',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '10px'
              }}>

                <b style={{ fontSize: '18px', color: '#111' }}>
                  Order #{o.id} • {o.customer_name}
                </b>

                <span style={{
                  background: '#FFF7ED',
                  padding: '6px 12px',
                  borderRadius: '999px',
                  fontWeight: '700',
                  color: '#111',
                  textTransform: 'uppercase',
                  fontSize: '13px'
                }}>
                  {o.status}
                </span>

              </div>

              <p style={{ color: '#666', margin: '8px 0' }}>
                📞 {o.customer_phone} • 📍 {o.customer_address || 'No address'}
                {' '}• 💰 ₹{o.total_amount} • {o.payment_method}
                {' '}• {o.created_at
                  ? new Date(o.created_at).toLocaleString('en-IN')
                  : ''}
              </p>

              <div style={{
                background: '#FFF7ED',
                padding: '12px',
                borderRadius: '8px',
                color: '#111'
              }}>

                {Array.isArray(o.items) && o.items.length > 0
                  ? o.items.map((it, idx) => (
                    <div
                      key={idx}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        padding: '4px 0'
                      }}
                    >
                      <span>
                        {it.is_veg ? '🟢' : '🔴'} {it.name} x {it.qty}
                      </span>

                      <span>
                        ₹{Number(it.price) * Number(it.qty)}
                      </span>
                    </div>
                  ))
                  : <span>No item details available</span>
                }

              </div>

              {/* ORDER STATUS ACTIONS */}

              <div style={{
                display: 'flex',
                gap: '8px',
                marginTop: '14px',
                flexWrap: 'wrap'
              }}>

                {o.status === 'pending' && (
                  <>
                    <button
                      onClick={() => updateOrderStatus(o.id, 'accepted')}
                      style={{
                        background: '#16a34a',
                        color: 'white',
                        border: 'none',
                        padding: '10px 18px',
                        borderRadius: '8px',
                        cursor: 'pointer',
                        fontWeight: '700'
                      }}
                    >
                      ✅ Accept
                    </button>

                    <button
                      onClick={() => updateOrderStatus(o.id, 'cancelled')}
                      style={{
                        background: '#ef4444',
                        color: 'white',
                        border: 'none',
                        padding: '10px 18px',
                        borderRadius: '8px',
                        cursor: 'pointer',
                        fontWeight: '700'
                      }}
                    >
                      ❌ Reject
                    </button>
                  </>
                )}

                {o.status === 'accepted' && (
                  <button
                    onClick={() => updateOrderStatus(o.id, 'preparing')}
                    style={{
                      background: '#EA580C',
                      color: 'white',
                      border: 'none',
                      padding: '10px 18px',
                      borderRadius: '8px',
                      cursor: 'pointer',
                      fontWeight: '700'
                    }}
                  >
                    👨‍🍳 Preparing
                  </button>
                )}

                {o.status === 'preparing' && (
                  <button
                    onClick={() => updateOrderStatus(o.id, 'ready')}
                    style={{
                      background: '#2563eb',
                      color: 'white',
                      border: 'none',
                      padding: '10px 18px',
                      borderRadius: '8px',
                      cursor: 'pointer',
                      fontWeight: '700'
                    }}
                  >
                    🍽️ Ready
                  </button>
                )}

                {o.status === 'ready' && (
                  <button
                    onClick={() => updateOrderStatus(o.id, 'out_for_delivery')}
                    style={{
                      background: '#7c3aed',
                      color: 'white',
                      border: 'none',
                      padding: '10px 18px',
                      borderRadius: '8px',
                      cursor: 'pointer',
                      fontWeight: '700'
                    }}
                  >
                    🛵 Out for Delivery
                  </button>
                )}

                {o.status === 'out_for_delivery' && (
                  <button
                    onClick={() => updateOrderStatus(o.id, 'delivered')}
                    style={{
                      background: '#16a34a',
                      color: 'white',
                      border: 'none',
                      padding: '10px 18px',
                      borderRadius: '8px',
                      cursor: 'pointer',
                      fontWeight: '700'
                    }}
                  >
                    ✅ Delivered
                  </button>
                )}

              </div>
            </div>
          ))}

        </div>
      </div>
    )
  }

  // ==================================================
  // CUSTOMER VIEW
  // ==================================================

  if (orderPlaced) {
    return (
      <div style={{
        maxWidth: '500px',
        margin: '80px auto',
        textAlign: 'center',
        fontFamily: 'Arial',
        background: 'white',
        padding: '40px',
        borderRadius: '16px',
        boxShadow: '0 4px 20px rgba(0,0,0,0.1)',
        color: '#111'
      }}>

        <div style={{ fontSize: '60px' }}>✅</div>

        <h1 style={{ color: '#16a34a' }}>
          Order Placed!
        </h1>

        <p>
          Thank you {customer.name}. {restaurant.name} received your order.
        </p>

        <p>
          ⏱️ Minimum <b>20 minutes</b> to serve you better.
        </p>

        <button
          onClick={() => {
            setOrderPlaced(false)
            setView('marketplace')
            setRestaurant(null)
          }}
          style={{
            background: '#EA580C',
            color: 'white',
            border: 'none',
            padding: '12px 24px',
            borderRadius: '8px',
            cursor: 'pointer',
            marginTop: '10px'
          }}
        >
          Back to Dronam →
        </button>

      </div>
    )
  }

  // ================= FILTER MENU ITEMS =================

  const filteredItems = (catId) =>
    items.filter(i =>
      i.category_id === catId &&
      (!vegOnly || i.is_veg) &&
      (i.name || '').toLowerCase().includes(search.toLowerCase())
    )

  if (!restaurant) {
    return (
      <div style={{
        textAlign: 'center',
        padding: '100px',
        fontFamily: 'Arial'
      }}>
        Select restaurant from Dronam
      </div>
    )
  }

  // ==================================================
  // CUSTOMER RESTAURANT MENU
  // ==================================================

  return (
    <div style={{
      background: '#FFF7ED',
      minHeight: '100vh',
      fontFamily: 'Arial, sans-serif',
      color: '#111'
    }}>

      {/* HEADER */}

      <div style={{
        background: 'white',
        boxShadow: '0 2px 10px rgba(0,0,0,0.08)'
      }}>

        <div style={{
          maxWidth: '1000px',
          margin: '0 auto',
          padding: '14px 20px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '10px'
        }}>

          <div style={{ fontSize: '22px', fontWeight: '800' }}>
            <span style={{ color: '#EA580C' }}>Dronam</span>
            <span style={{ fontSize: '13px', color: '#666' }}> x H2H</span>
          </div>

          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>

            <button
              onClick={() => setView('marketplace')}
              style={{
                padding: '10px 16px',
                borderRadius: '999px',
                border: '1px solid #ddd',
                background: 'white',
                color: '#111',
                cursor: 'pointer'
              }}
            >
              ← All Restaurants
            </button>

            <button
              onClick={() => setView('admin')}
              style={{
                padding: '10px 16px',
                borderRadius: '999px',
                border: '1px solid #ddd',
                background: 'white',
                color: '#111',
                cursor: 'pointer'
              }}
            >
              🍽️ Admin
            </button>

            <button
              onClick={() => setShowCart(!showCart)}
              style={{
                background: '#EA580C',
                color: 'white',
                border: 'none',
                padding: '10px 18px',
                borderRadius: '999px',
                cursor: 'pointer',
                fontWeight: '700'
              }}
            >
              🛒 Cart • {totalQty} • ₹{total}
            </button>

          </div>
        </div>
      </div>

      <div style={{
        maxWidth: '1000px',
        margin: '0 auto',
        padding: '20px'
      }}>

        {/* RESTAURANT DETAILS */}

        <div style={{
          background: 'white',
          borderRadius: '16px',
          padding: '24px',
          boxShadow: '0 2px 12px rgba(0,0,0,0.06)',
          display: 'flex',
          gap: '20px',
          flexWrap: 'wrap'
        }}>

          <div style={{
            width: '80px',
            height: '80px',
            background: '#EA580C',
            borderRadius: '16px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: '36px'
          }}>
            👑
          </div>

          <div style={{ flex: 1 }}>

            <h1 style={{
              margin: '0',
              fontSize: '28px',
              color: '#111'
            }}>
              {restaurant.name}

              <span style={{
                background: '#16a34a',
                color: 'white',
                fontSize: '13px',
                padding: '4px 8px',
                borderRadius: '6px',
                marginLeft: '8px'
              }}>
                ⭐ {restaurant.rating}
              </span>
            </h1>

            <p style={{ color: '#666', margin: '6px 0' }}>
              {restaurant.cuisine}
            </p>

            <p style={{
              color: '#666',
              margin: '4px 0',
              fontSize: '14px'
            }}>
              📍 {restaurant.address} • ⏱️ {restaurant.delivery_time}
              {' '}• 🚚 ₹{restaurant.delivery_fee}
              {' '}• <span style={{
                color: '#16a34a',
                fontWeight: '700'
              }}>
                ● Open Now
              </span>
            </p>

            <p style={{
              fontSize: '13px',
              color: '#EA580C',
              fontWeight: '700'
            }}>
              🏷️ {restaurant.listing_type?.toUpperCase()} LISTING
              {restaurant.is_featured && ' • ⭐ FEATURED'}
            </p>

          </div>
        </div>

        {/* SEARCH AND VEG FILTER */}

        <div style={{
          display: 'flex',
          gap: '10px',
          margin: '20px 0',
          flexWrap: 'wrap',
          position: 'sticky',
          top: '10px',
          zIndex: 9,
          background: '#FFF7ED',
          padding: '10px 0'
        }}>

          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search in this restaurant..."
            style={{
              flex: 1,
              minWidth: '200px',
              padding: '12px 16px',
              borderRadius: '999px',
              border: '1px solid #ddd',
              outline: 'none',
              fontSize: '15px',
              background: 'white',
              color: '#111'
            }}
          />

          <button
            onClick={() => setVegOnly(!vegOnly)}
            style={{
              padding: '12px 18px',
              borderRadius: '999px',
              border: vegOnly ? '2px solid #16a34a' : '1px solid #ddd',
              background: vegOnly ? '#dcfce7' : 'white',
              color: '#111',
              cursor: 'pointer',
              fontWeight: '700'
            }}
          >
            {vegOnly ? '✅ Veg Only' : '🟢 Veg Only'}
          </button>

        </div>

        {/* MENU CATEGORIES */}

        {categories.map(cat => {

          const list = filteredItems(cat.id)

          if (list.length === 0) return null

          return (
            <div key={cat.id} style={{ marginBottom: '24px' }}>

              <h2 style={{
                fontSize: '20px',
                borderLeft: '4px solid #EA580C',
                paddingLeft: '10px',
                color: '#111'
              }}>
                {cat.name}
                <span style={{
                  fontSize: '13px',
                  color: '#999'
                }}>
                  {' '}({list.length})
                </span>
              </h2>

              {list.map(item => {

                const inCart = cart.find(c => c.id === item.id)

                return (
                  <div
                    key={item.id}
                    style={{
                      background: 'white',
                      borderRadius: '12px',
                      padding: '16px',
                      margin: '10px 0',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: '12px',
                      boxShadow: '0 1px 6px rgba(0,0,0,0.05)'
                    }}
                  >

                    <div>
                      <div style={{
                        fontWeight: '700',
                        fontSize: '16px',
                        color: '#111'
                      }}>
                        {item.is_veg ? '🟢' : '🔴'} {item.name}
                      </div>

                      <div style={{
                        color: '#EA580C',
                        fontWeight: '800',
                        marginTop: '6px'
                      }}>
                        ₹{item.price}
                        <span style={{
                          color: '#999',
                          fontSize: '12px',
                          marginLeft: '5px'
                        }}>
                          incl. 5% GST
                        </span>
                      </div>
                    </div>

                    <div>

                      {inCart ? (

                        <div style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '10px',
                          background: '#FFF7ED',
                          padding: '6px 10px',
                          borderRadius: '999px',
                          border: '1px solid #EA580C'
                        }}>

                          <button
                            onClick={() => removeFromCart(item.id)}
                            style={{
                              border: 'none',
                              background: 'white',
                              width: '28px',
                              height: '28px',
                              borderRadius: '50%',
                              cursor: 'pointer',
                              fontWeight: '800',
                              color: '#111'
                            }}
                          >
                            −
                          </button>

                          <b style={{ color: '#111' }}>
                            {inCart.qty}
                          </b>

                          <button
                            onClick={() => addToCart(item)}
                            style={{
                              border: 'none',
                              background: '#EA580C',
                              color: 'white',
                              width: '28px',
                              height: '28px',
                              borderRadius: '50%',
                              cursor: 'pointer',
                              fontWeight: '800'
                            }}
                          >
                            +
                          </button>

                        </div>

                      ) : (

                        <button
                          onClick={() => addToCart(item)}
                          style={{
                            background: 'white',
                            color: '#EA580C',
                            border: '2px solid #EA580C',
                            padding: '8px 20px',
                            borderRadius: '999px',
                            cursor: 'pointer',
                            fontWeight: '800'
                          }}
                        >
                          ADD +
                        </button>

                      )}

                    </div>
                  </div>
                )
              })}

            </div>
          )
        })}

        {categories.length === 0 && (
          <div style={{
            background: 'white',
            padding: '30px',
            borderRadius: '12px',
            textAlign: 'center'
          }}>
            No menu categories available.
          </div>
        )}

        {/* CART MODAL */}

        {showCart && (

          <div
            onClick={() => setShowCart(false)}
            style={{
              position: 'fixed',
              inset: '0',
              background: 'rgba(0,0,0,0.5)',
              zIndex: 100,
              display: 'flex',
              alignItems: 'flex-end',
              justifyContent: 'center'
            }}
          >

            <div
              onClick={e => e.stopPropagation()}
              style={{
                background: 'white',
                width: '100%',
                maxWidth: '1000px',
                borderRadius: '20px 20px 0 0',
                padding: '20px',
                maxHeight: '85vh',
                overflowY: 'auto',
                color: '#111',
                boxSizing: 'border-box'
              }}
            >

              <div style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center'
              }}>

                <h3 style={{ margin: '0', color: '#111' }}>
                  🛒 Cart - {restaurant.name}
                </h3>

                <button
                  onClick={() => setShowCart(false)}
                  style={{
                    background: '#eee',
                    border: 'none',
                    width: '32px',
                    height: '32px',
                    borderRadius: '50%',
                    cursor: 'pointer',
                    color: '#111'
                  }}
                >
                  ✕
                </button>

              </div>

              {cart.length === 0 ? (

                <p>Your cart is empty.</p>

              ) : (

                <>

                  {/* CART ITEMS */}

                  <div style={{ marginTop: '12px' }}>

                    {cart.map(c => (

                      <div
                        key={c.id}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          padding: '8px 0',
                          borderBottom: '1px solid #eee'
                        }}
                      >
                        <span>
                          {c.is_veg ? '🟢' : '🔴'} {c.name} x {c.qty}
                        </span>

                        <b>
                          ₹{Number(c.price) * c.qty}
                        </b>

                      </div>
                    ))}

                  </div>

                  {/* TOTAL */}

                  <div style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    marginTop: '12px',
                    fontSize: '18px'
                  }}>
                    <b>Total</b>
                    <b>₹{total}</b>
                  </div>

                  {/* CUSTOMER DETAILS */}

                  <div style={{
                    display: 'grid',
                    gap: '10px',
                    marginTop: '14px'
                  }}>

                    <input
                      placeholder="Your Name *"
                      value={customer.name}
                      onChange={e => setCustomer({
                        ...customer,
                        name: e.target.value
                      })}
                      style={{
                        padding: '12px',
                        borderRadius: '8px',
                        border: '1px solid #ddd',
                        background: 'white',
                        color: '#111'
                      }}
                    />

                    <input
                      placeholder="Phone *"
                      type="tel"
                      value={customer.phone}
                      onChange={e => setCustomer({
                        ...customer,
                        phone: e.target.value
                      })}
                      style={{
                        padding: '12px',
                        borderRadius: '8px',
                        border: '1px solid #ddd',
                        background: 'white',
                        color: '#111'
                      }}
                    />

                    <input
                      placeholder="Delivery Address"
                      value={customer.address}
                      onChange={e => setCustomer({
                        ...customer,
                        address: e.target.value
                      })}
                      style={{
                        padding: '12px',
                        borderRadius: '8px',
                        border: '1px solid #ddd',
                        background: 'white',
                        color: '#111'
                      }}
                    />

                    {/* <button
                      onClick={placeOrder}
                      disabled={submitting}
                      style={{
                        background: submitting ? '#999' : '#16a34a',
                        color: 'white',
                        border: 'none',
                        padding: '16px',
                        borderRadius: '10px',
                        fontWeight: '800',
                        cursor: submitting ? 'not-allowed' : 'pointer'
                      }}
                    >
                      {submitting
                        ? 'Placing Order...'
                        : `Place Order • COD • ₹${total} →`}
                    </button> */}

                                                       {/* PAYMENT METHOD - COD + UPI */}
                    <div style={{ display: 'grid', gap: '8px' }}>
                      <label style={{ display: 'flex', alignItems: 'center', gap: '10px', background: paymentMethod === 'COD' ? '#dcfce7' : 'white', border: paymentMethod === 'COD' ? '2px solid #16a34a' : '1px solid #ddd', padding: '12px', borderRadius: '10px', cursor: 'pointer', color: '#111' }}>
                        <input type="radio" checked={paymentMethod === 'COD'} onChange={() => setPaymentMethod('COD')} />
                        <span>💵 <b>Cash on Delivery (COD)</b> - Pay cash to delivery boy</span>
                      </label>
                      <label style={{ display: 'flex', alignItems: 'center', gap: '10px', background: paymentMethod === 'UPI' ? '#FFF7ED' : 'white', border: paymentMethod === 'UPI' ? '2px solid #EA580C' : '1px solid #ddd', padding: '12px', borderRadius: '10px', cursor: 'pointer', color: '#111' }}>
                        <input type="radio" checked={paymentMethod === 'UPI'} onChange={() => setPaymentMethod('UPI')} />
                        <span>📱 <b>Pay via UPI</b> - Pay directly to {restaurant.name}</span>
                      </label>
                    </div>

                    {paymentMethod === 'UPI' && (
                      <div style={{ background: '#FFF7ED', border: '1px solid #EA580C', borderRadius: '12px', padding: '16px', textAlign: 'center', color: '#111' }}>
                        <p style={{ margin: '0 0 10px', fontWeight: '700' }}>Scan with 【entity-GPay¦canonical_name=GPay】 / 【entity-PhonePe¦canonical_name=PhonePe】 / 【entity-Paytm¦canonical_name=Paytm】</p>
                        <img src={restaurant.upi_qr_url || '/royal-park-qr.png'} alt="UPI QR" style={{ width: '180px', height: '180px', objectFit: 'contain', background: 'white', padding: '10px', borderRadius: '12px' }} />
                        <p style={{ fontSize: '13px', color: '#666', margin: '10px 0 0' }}>Pay ₹{total} to {restaurant.upi_name || restaurant.name}<br />Money goes DIRECTLY to hotel. 0% commission.</p>
                        <p style={{ fontSize: '12px', color: '#EA580C', fontWeight: '700' }}>After paying, click Place Order below ↓</p>
                      </div>
                    )}

                    <button
                      onClick={placeOrder}
                      disabled={submitting}
                      style={{
                        background: submitting ? '#999' : '#16a34a',
                        color: 'white',
                        border: 'none',
                        padding: '16px',
                        borderRadius: '10px',
                        fontWeight: '800',
                        cursor: submitting ? 'not-allowed' : 'pointer'
                      }}
                    >
                      {submitting
                        ? 'Placing Order...'
                        : paymentMethod === 'UPI'
                        ? `I Have Paid via UPI • Place Order • ₹${total} →`
                        : `Place Order • COD • ₹${total} →`}
                    </button>
                  </div>

                </>
              )}

            </div>
          </div>
        )}

      </div>
    </div>
  )
}

export default App
