import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import LanguageProvider from './components/LanguageProvider';
import App from './App';
import AdminPage from './pages/AdminPage';
import './index.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
	<React.StrictMode>
		<LanguageProvider>
			<BrowserRouter>
				<Routes>
					<Route path="/admin/*" element={<AdminPage />} />
					<Route path="*" element={<App />} />
				</Routes>
			</BrowserRouter>
		</LanguageProvider>
	</React.StrictMode>
);
