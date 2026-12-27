import CreateActivityForm from "@/components/CreateActivityForm";

export default function CreateActivityPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-3">
      <p className="text-sm font-bold text-[#7c3aed]">Bring your people together</p>
      <h1 className="text-3xl font-black tracking-tight">Create an activity</h1>
      <p className="mb-6 text-sm text-[#6b6880]">
        Add the details so others know what the plan is.
      </p>
      <CreateActivityForm />
    </div>
  );
}
