import { describe, expect, it } from "vitest";
import {
  hansardDay,
  hansardQuery,
  hansardUrl,
  parseHansard,
  speakerOf,
} from "../src/clips/hansard";

const XML = `<?xml version="1.0" encoding="UTF-8"?>
<Hansard xml:lang="EN">
  <ExtractedInformation><ExtractedItem Name="Date">Thursday, February 5, 2026</ExtractedItem></ExtractedInformation>
  <HansardBody>
    <OrderOfBusiness id="1" Rubric="StatementsByMembers"><Intervention Type="Debate" id="9"><PersonSpeaking><Affiliation DbId="1" Type="2">Someone (Somewhere, Lib.)</Affiliation>: </PersonSpeaking><Content><ParaText>Not Question Period.</ParaText></Content></Intervention></OrderOfBusiness>
    <OrderOfBusiness id="13341001" Rubric="OralQuestionPeriod">
      <OrderOfBusinessTitle>Oral Questions</OrderOfBusinessTitle>
      <SubjectOfBusiness id="13341005">
        <FloorLanguage language="FR">[<I>Translation</I>]</FloorLanguage>
        <SubjectOfBusinessTitle>The Economy</SubjectOfBusinessTitle>
        <SubjectOfBusinessContent>
          <Intervention Type="Debate" ToC="Yes" id="13341004">
            <PersonSpeaking><Affiliation DbId="322132" Type="9">Hon. Pierre Poilievre (Leader of the Opposition, CPC)</Affiliation>: </PersonSpeaking>
            <Content><ParaText id="1">Mr. Speaker, since this <Affiliation DbId="314774" Type="1">Prime Minister</Affiliation> came to power &amp; promised.</ParaText><ParaText id="2">Why?</ParaText></Content>
          </Intervention>
          <Timestamp Hr="14" Mn="20">(1420)</Timestamp>
          <Intervention Type="Answer" id="13341012">
            <PersonSpeaking><Affiliation DbId="318631" Type="4">Hon. François-Philippe Champagne (Minister of Finance and National Revenue, Lib.)</Affiliation>: </PersonSpeaking>
            <Content><ParaText id="3">Mr. Speaker, a letter.</ParaText></Content>
          </Intervention>
        </SubjectOfBusinessContent>
      </SubjectOfBusiness>
      <SubjectOfBusiness id="13341015">
        <FloorLanguage language="EN">[<I>English</I>]</FloorLanguage>
        <SubjectOfBusinessTitle>Automotive Industry</SubjectOfBusinessTitle>
        <SubjectOfBusinessContent>
          <Intervention Type="Question" id="7">
            <PersonSpeaking><Affiliation DbId="317883" Type="2">Abdelhaq Sari (Bourassa, Lib.)</Affiliation>: </PersonSpeaking>
            <Content><ParaText id="4">Mr. Speaker, cars.</ParaText></Content>
          </Intervention>
          <Intervention Type="Debate" id="8">
            <PersonSpeaking><Affiliation DbId="319011" Type="15">The Speaker</Affiliation>: </PersonSpeaking>
            <Content><ParaText id="5">Order.</ParaText></Content>
          </Intervention>
        </SubjectOfBusinessContent>
      </SubjectOfBusiness>
    </OrderOfBusiness>
  </HansardBody>
</Hansard>`;

describe("Hansard", () => {
  it("builds the record's address", () => {
    expect(hansardUrl("451", 80)).toBe(
      "https://www.ourcommons.ca/Content/House/451/Debates/080/HAN080-E.XML",
    );
  });

  it("reads a date and a speaker's label", () => {
    expect(hansardDay("Thursday, February 5, 2026")).toBe("2026-02-05");
    expect(speakerOf("Hon. Pierre Poilievre (Leader of the Opposition, CPC)")).toEqual({
      name: "Pierre Poilievre",
      detail: "Leader of the Opposition",
      isRole: true,
      party: "CPC",
    });
    expect(speakerOf("Abdelhaq Sari (Bourassa, Lib.)")).toEqual({
      name: "Abdelhaq Sari",
      detail: "Bourassa",
      isRole: false,
      party: "Lib.",
    });
    expect(speakerOf("Right Hon. Mark Carney (Prime Minister, Lib.)").name).toBe("Mark Carney");
  });

  it("keeps Oral Questions only, with subject, language, clock and speaker", () => {
    const s = parseHansard(XML, "451", 80);
    expect(s.day).toBe("2026-02-05");
    expect(s.items.map((i) => i.name)).toEqual([
      "Pierre Poilievre",
      "François-Philippe Champagne",
      "Abdelhaq Sari",
    ]);
    const [a, b, c] = s.items;
    expect(a?.subject).toBe("The Economy");
    expect(a?.lang).toBe("FR");
    expect(a?.clock).toBe("");
    expect(a?.text).toBe("Mr. Speaker, since this Prime Minister came to power & promised.\nWhy?");
    expect(a?.personId).toBe("322132");
    expect(b?.clock).toBe("14:20");
    expect(b?.kind).toBe("Answer");
    expect(b?.isRole).toBe(true);
    expect(c?.subject).toBe("Automotive Industry");
    expect(c?.lang).toBe("EN");
    expect(c?.detail).toBe("Bourassa");
  });

  it("is empty for a record with no Question Period", () => {
    expect(
      parseHansard(
        '<Hansard><ExtractedItem Name="Date">Friday, May 1, 2026</ExtractedItem></Hansard>',
        "451",
        1,
      ).items,
    ).toEqual([]);
  });

  it("makes a search from words and phrases only", () => {
    expect(hansardQuery('battery "per-vehicle" OR NEAR(x)')).toBe(
      '"battery" "per vehicle" "OR" "NEAR" "x"',
    );
    expect(hansardQuery("  ")).toBe("");
  });
});
