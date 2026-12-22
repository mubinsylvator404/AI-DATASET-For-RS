import { useState } from "react";
import { useForm } from "react-hook-form";
import { useLocation, useNavigate } from "react-router";
import { Button, Card, Field, Logo, Notice, ThemeButton, inputClass } from "../../components/ui";
import { api, messageOf } from "../../services/api";

export default function Login() {
  const navigate = useNavigate();
  const from = (useLocation().state as { from?: string } | null)?.from ?? "/admin";
  const [error, setError] = useState<string | null>(null);
  const { register, handleSubmit, formState } = useForm<{ email: string; password: string }>();
  const signIn = handleSubmit(async (values) => {
    setError(null);
    try {
      await api("/admin/login", { body: values });
      navigate(from, { replace: true });
    } catch (e) {
      setError(messageOf(e));
    }
  });
  return (
    <div lang="en" className="flex min-h-dvh items-center justify-center px-4">
      <Card className="w-full max-w-md p-7">
        <div className="flex items-center justify-between"><Logo /><ThemeButton /></div>
        <h1 className="mt-6 text-2xl font-bold">Researcher sign in</h1>
        <form onSubmit={signIn} className="mt-5 space-y-4">
          <Field label="Email"><input type="email" required autoComplete="username" className={inputClass} {...register("email")} /></Field>
          <Field label="Password"><input type="password" required autoComplete="current-password" className={inputClass} {...register("password")} /></Field>
          {error && <Notice>{error}</Notice>}
          <Button type="submit" busy={formState.isSubmitting} className="w-full">Sign in</Button>
        </form>
      </Card>
    </div>
  );
}
