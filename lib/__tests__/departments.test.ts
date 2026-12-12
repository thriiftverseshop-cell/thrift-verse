import {
  departmentColumns,
  departmentLabel,
  departmentMatches,
  departmentProblem,
  departmentsReady,
  usesDepartment,
} from "@/lib/departments";

const clothing = { has_department: true };
const books = { has_department: false };
const before081 = {};

describe("departmentMatches", () => {
  it("adds unisex pieces to Women and Men, not to Kids", () => {
    expect(departmentMatches("women")).toEqual(["women", "unisex"]);
    expect(departmentMatches("men")).toEqual(["men", "unisex"]);
    expect(departmentMatches("kids")).toEqual(["kids"]);
  });
});

describe("departmentsReady / usesDepartment", () => {
  it("is ready once any category carries the 081 column", () => {
    expect(departmentsReady([before081, before081])).toBe(false);
    expect(departmentsReady([books])).toBe(true);
  });

  it("only categories that ask use a department", () => {
    expect(usesDepartment(clothing)).toBe(true);
    expect(usesDepartment(books)).toBe(false);
    expect(usesDepartment(before081)).toBe(false);
    expect(usesDepartment(null)).toBe(false);
  });
});

describe("departmentProblem", () => {
  it("asks a new listing in a category with departments", () => {
    expect(departmentProblem(clothing, null, true)).toBe("Pick who it's for");
    expect(departmentProblem(clothing, "women", true)).toBeUndefined();
  });

  it("never asks when editing, or in a category without departments", () => {
    expect(departmentProblem(clothing, null, false)).toBeUndefined();
    expect(departmentProblem(books, null, true)).toBeUndefined();
  });
});

describe("departmentColumns", () => {
  it("sends nothing before 081 is applied", () => {
    expect(departmentColumns(before081, "men")).toEqual({});
    expect(departmentColumns(undefined, "men")).toEqual({});
  });

  it("sends the pick for a category that asks, and clears it otherwise", () => {
    expect(departmentColumns(clothing, "kids")).toEqual({ department: "kids" });
    expect(departmentColumns(clothing, null)).toEqual({ department: null });
    expect(departmentColumns(books, "kids")).toEqual({ department: null });
  });
});

describe("departmentLabel", () => {
  it("names each department", () => {
    expect(departmentLabel("unisex")).toBe("Unisex");
    expect(departmentLabel(null)).toBeNull();
  });
});
