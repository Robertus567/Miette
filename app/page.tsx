import { tryDemo } from "@/lib/actions/auth";
export default function P() { async function a() { "use server"; await tryDemo("pemilik"); } return <form action={a}><button>coba</button></form>; }
