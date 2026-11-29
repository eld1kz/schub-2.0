// supabase/share-photos.sql: who can switch on photos for share images
import { afterAll, describe, expect, it } from "vitest";
import { expectNoChange, id, service, signedOut, signInAs, teamId } from "./helpers";

// Testerson Robotics: owned by student 14
const team = teamId(4);

afterAll(async () => {
  await service.from("teams").update({ show_photos: false }).eq("id", team);
  await service.from("profiles").update({ share_photo: false }).in("id", [id(1), id(14)]);
});

describe("photos on share images", () => {
  it("are off until someone switches them on, and the images can read both switches", async () => {
    expect((await signedOut().from("teams").select("show_photos").eq("id", team).single()).data).toEqual({ show_photos: false });
    expect((await signedOut().from("profiles").select("share_photo").eq("id", id(14)).single()).data).toEqual({ share_photo: false });
    const { data } = await service.from("profiles").select("id").eq("share_photo", true);
    expect(data).toEqual([]);
  });

  it("only the team's owner switches them on for a team", async () => {
    const [member, other] = await Promise.all([signInAs(1), signInAs(2)]);
    await expectNoChange(["teams"], async () => {
      for (const client of [member, other, signedOut()]) await client.from("teams").update({ show_photos: true }).eq("id", team);
    });
    const owner = await signInAs(14);
    expect((await owner.from("teams").update({ show_photos: true }).eq("id", team).select("show_photos")).data).toEqual([{ show_photos: true }]);
  });

  it("only you allow your own photo", async () => {
    const [me, owner] = await Promise.all([signInAs(1), signInAs(14)]);
    await expectNoChange(["profiles"], async () => {
      for (const client of [owner, signedOut()]) await client.from("profiles").update({ share_photo: true }).eq("id", id(1));
    });
    expect((await me.from("profiles").update({ share_photo: true }).eq("id", id(1)).select("share_photo")).data).toEqual([{ share_photo: true }]);
  });
});
