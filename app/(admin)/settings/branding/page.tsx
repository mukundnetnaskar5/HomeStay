import { getCurrentMembership } from "@/lib/tenant";
import { SubpageHeader } from "../_components/subpage-header";
import { BrandingForm } from "./branding-form";

export default async function BrandingPage() {
  const membership = await getCurrentMembership();
  const tenant = membership?.tenant;

  return (
    <div className="space-y-5">
      <SubpageHeader
        title="Property profile"
        description="Your homestay's name and header photo."
      />
      {tenant ? (
        <BrandingForm
          initial={{
            name: tenant.name,
            contactPhone: tenant.contactPhone ?? "",
            coverImageUrl: tenant.coverImageUrl ?? "",
          }}
        />
      ) : null}
    </div>
  );
}
