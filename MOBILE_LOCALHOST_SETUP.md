# Access Your Localhost Website on Mobile

## Your Configuration

**Computer IP Address:** `192.168.29.198`

**Frontend URL (Mobile):** `http://192.168.29.198:5173`

**Backend URL:** `http://192.168.29.198:3000`

---

## How to Use

### 1. Start Your Servers

**Terminal 1 - Backend:**

```bash
cd server
npm start
```

**Terminal 2 - Frontend:**

```bash
cd "blogging website - frontend"
npm run dev
```

### 2. Connect Your Mobile Device

1. **Connect to Same WiFi:** Make sure your mobile device is on the **same WiFi network** as your computer

2. **Open Browser on Mobile:** Use Chrome, Safari, or any browser

3. **Enter URL:**

   ```
   http://192.168.29.198:5173
   ```

4. **You're Done!** The website should now load on your mobile device

---

## Firewall Settings (If Website Doesn't Load)

If your mobile can't connect, you may need to allow the ports through Windows Firewall:

### Option 1: Quick Fix (Disable Firewall Temporarily)

⚠️ **Not recommended for security**

1. Search for "Windows Defender Firewall"
2. Click "Turn Windows Defender Firewall on or off"
3. Turn off for Private networks only
4. Test connection
5. **Remember to turn it back on!**

### Option 2: Create Firewall Rules (Recommended)

**Allow Port 3000 (Backend):**

```powershell
New-NetFirewallRule -DisplayName "Node Backend 3000" -Direction Inbound -LocalPort 3000 -Protocol TCP -Action Allow
```

**Allow Port 5173 (Frontend):**

```powershell
New-NetFirewallRule -DisplayName "Vite Dev Server 5173" -Direction Inbound -LocalPort 5173 -Protocol TCP -Action Allow
```

Run these commands in PowerShell as Administrator.

---

## Troubleshooting

### Problem: "Cannot GET /" or Connection Refused

**Solution 1:** Check if servers are running

- Backend should show: `listening on port -->3000`
- Frontend should show: `Local: http://localhost:5173` and `Network: http://192.168.29.198:5173`

**Solution 2:** Check firewall (see above)

**Solution 3:** Verify IP address

```bash
ipconfig | findstr /i "IPv4"
```

Make sure you're using the correct IP (192.168.29.198)

### Problem: CORS Error

Already fixed! The backend now accepts requests from:

- `http://localhost:5173`
- `http://127.0.0.1:5173`
- `http://192.168.29.198:5173`

### Problem: Mobile Can't Connect

1. **Check WiFi:** Both devices must be on the **same network**
2. **Ping Test:** From your computer, try `ping [mobile-ip]`
3. **Network Type:** Make sure you're on a **Private network**, not Public
4. **Router Settings:** Some routers have "AP Isolation" - disable it

---

## Switch Back to Localhost (Development on Computer Only)

When you're done testing on mobile and want to use localhost again:

**Update `.env` file:**

```
VITE_SERVER_DOMAIN=http://localhost:3000
```

Then restart the frontend server.

---

## Your IP Address Changed?

If your computer gets a new IP address (common with DHCP):

1. **Find new IP:**

   ```bash
   ipconfig | findstr /i "IPv4"
   ```

2. **Update 3 places:**

   - `.env` file: `VITE_SERVER_DOMAIN`
   - `server.js`: CORS origins array
   - This document for reference

3. **Restart both servers**

---

## Current Configuration Files

### ✅ Already Updated:

**vite.config.js:**

```javascript
server: {
  host: '0.0.0.0', // Allow network access
  port: 5173,
}
```

**server.js:**

```javascript
server.use(
  cors({
    origin: [
      "http://localhost:5173",
      "http://127.0.0.1:5173",
      "http://192.168.29.198:5173",
    ],
    credentials: true,
  })
);
```

**.env:**

```
VITE_SERVER_DOMAIN=http://192.168.29.198:3000
```

---

## Security Note

⚠️ **These settings are for DEVELOPMENT only!**

For production:

- Never use IP addresses directly
- Use proper domain names
- Configure CORS properly with specific origins
- Use HTTPS
- Don't expose development servers to the internet

---

## Quick Reference

| What             | URL                          |
| ---------------- | ---------------------------- |
| Computer Browser | `http://localhost:5173`      |
| Mobile Browser   | `http://192.168.29.198:5173` |
| Backend (both)   | Uses IP automatically        |

**Remember:** Restart servers after changing configuration files!
