export default function Home() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center p-24">
      <div className="z-10 max-w-5xl w-full items-center justify-between font-mono text-sm">
        <h1 className="text-4xl font-bold text-center mb-8">
          API Subscription Manager
        </h1>
        <p className="text-center text-muted-foreground mb-8">
          Manage and monitor your third-party API subscriptions
        </p>
        <div className="text-center">
          <p className="text-sm text-muted-foreground">
            Project setup complete. Ready for development.
          </p>
        </div>
      </div>
    </main>
  );
}