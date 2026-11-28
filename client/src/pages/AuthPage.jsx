import { useContext, useState } from "react";
import {
  CircleCheck,
  Eye,
  EyeOff,
  LockKeyhole,
  Mail,
  UserRound,
} from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Button, ErrorMessage, Input } from "../components/Controls";
import { AuthContext } from "../context/contexts";
import { apiError, authApi } from "../services/api";

function formErrors(values, register) {
  const errors = {};
  if (
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim()) ||
    values.email.length > 254
  ) {
    errors.email = "Enter a valid email address.";
  }
  if (!values.password) errors.password = "Enter your password.";
  else if (new TextEncoder().encode(values.password).length > 72)
    errors.password = "Use at most 72 bytes for your password.";
  else if (
    register &&
    !/^(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9]).{8,}$/s.test(values.password)
  ) {
    errors.password =
      "Use at least 8 characters with an uppercase letter, a lowercase letter and a number.";
  }
  if (register && values.name.trim().length < 2)
    errors.name = "Enter your full name.";
  if (register && !values.confirmPassword)
    errors.confirmPassword = "Confirm your password.";
  else if (register && values.password !== values.confirmPassword)
    errors.confirmPassword = "Passwords do not match.";
  return errors;
}

export function AuthPage({ register = false }) {
  const { login } = useContext(AuthContext);
  const location = useLocation();
  const navigate = useNavigate();
  const [values, setValues] = useState({
    name: "",
    email: location.state?.email ?? "",
    password: "",
    confirmPassword: "",
  });
  const [errors, setErrors] = useState({});
  const [problem, setProblem] = useState("");
  const [pending, setPending] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const fields = [
    ...(register
      ? [
          {
            id: "name",
            label: "Full name",
            autoComplete: "name",
            maxLength: 100,
            placeholder: "Your full name",
            leftIcon: UserRound,
          },
        ]
      : []),
    {
      id: "email",
      label: "Email address",
      type: "email",
      autoComplete: "username",
      maxLength: 254,
      placeholder: "you@example.com",
      leftIcon: Mail,
    },
    {
      id: "password",
      label: "Password",
      type: showPassword ? "text" : "password",
      autoComplete: register ? "new-password" : "current-password",
      placeholder: "Enter your password",
      leftIcon: LockKeyhole,
      hint: register
        ? "8+ characters with uppercase, lowercase and a number."
        : undefined,
      suffix: (
        <button
          type="button"
          className="icon-button password-toggle"
          onClick={() => setShowPassword(!showPassword)}
          aria-label={showPassword ? "Hide password" : "Show password"}
        >
          {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
        </button>
      ),
    },
    ...(register
      ? [
          {
            id: "confirmPassword",
            label: "Confirm password",
            type: showPassword ? "text" : "password",
            autoComplete: "new-password",
            placeholder: "Re-enter your password",
            leftIcon: LockKeyhole,
          },
        ]
      : []),
  ];

  async function submit(event) {
    event.preventDefault();
    const nextErrors = formErrors(values, register);
    setErrors(nextErrors);
    setProblem("");
    if (Object.keys(nextErrors).length > 0) return;
    setPending(true);
    try {
      const email = values.email.trim().toLowerCase();
      if (register) {
        await authApi.register({ ...values, name: values.name.trim(), email });
        navigate("/login", {
          replace: true,
          state: { email, registered: true },
        });
      } else {
        await login({ email, password: values.password });
      }
    } catch (error) {
      const failure = apiError(error);
      setErrors(failure.fields ?? {});
      if (!Object.keys(failure.fields ?? {}).length)
        setProblem(failure.message);
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <h1>{register ? "Create an account" : "Welcome back"}</h1>
      <p className="auth-intro">
        {register
          ? "Start keeping track of your blood glucose readings."
          : "Sign in to see your glucose readings and reports."}
      </p>
      {!register && location.state?.registered && (
        <div className="success-banner" role="status">
          <CircleCheck size={19} aria-hidden="true" />
          Account created. Sign in to get started.
        </div>
      )}
      <form className="auth-fields" noValidate onSubmit={submit}>
        {fields.map(({ id, ...field }) => (
          <Input
            key={id}
            id={id}
            required
            {...field}
            value={values[id]}
            error={errors[id]}
            onChange={(event) => {
              setValues({ ...values, [id]: event.target.value });
              setErrors({ ...errors, [id]: undefined });
            }}
          />
        ))}
        <ErrorMessage>{problem}</ErrorMessage>
        <Button type="submit" disabled={pending}>
          {pending
            ? register
              ? "Creating account…"
              : "Signing in…"
            : register
              ? "Create account"
              : "Sign in"}
        </Button>
      </form>
      <p className="auth-switch">
        {register ? "Already have an account?" : "New to Sweety?"}{" "}
        <Link to={register ? "/login" : "/register"}>
          {register ? "Sign in" : "Create an account"}
        </Link>
      </p>
    </>
  );
}
