import React from 'react'
import ReactDOM from 'react-dom/client'
import App from '../app.jsx' // Importando o app original do nível acima
import './index.css'

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)
