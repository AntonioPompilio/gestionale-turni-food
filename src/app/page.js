import LoginForm from '@/app/ui/login-form';
//pagina principale, quella che viene visualizzata all'avvio del server
//tracking-tight = spazio tra le lettere, leading relaxed =interlinea aumentata
export default function Page() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-gray-50 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-blue-100 via-white to-gray-50 px-4 sm:px-6 lg:px-8">
      <div className="z-10 max-w-4xl w-full text-center mb-10 space-y-4">
        <h1 className="text-4xl md:text-5xl font-extrabold tracking-tight text-gray-900 drop-shadow-sm">
          <span className="text-blue-600">ShiftFlow</span>, La piattaforma smart per la gestione dei turni di lavoro
        </h1>
        <p className="text-lg md:text-xl text-gray-600 max-w-2xl mx-auto leading-relaxed">
          Automatizza la pianificazione, ottimizza le risorse e migliora l’organizzazione aziendale.
        </p>
      </div>

      <div className="w-full max-w-md">
        <LoginForm />
      </div>

      <footer className="mt-16 text-center text-sm text-gray-400">
        &copy; {new Date().getFullYear()} ShiftFlow. All rights reserved.
      </footer>
    </main>
  );
}
