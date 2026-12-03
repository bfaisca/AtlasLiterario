using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace AtlasLiterario.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddBookNormalizedTitle : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "normalized_title",
                table: "book",
                type: "character varying(500)",
                maxLength: 500,
                nullable: false,
                defaultValue: "");

            // Backfill: same rule as TextNormalizer.NormalizeForComparison (lower-case, no accents, single spaces).
            // translate() instead of the unaccent extension so the migration needs no extra privileges.
            migrationBuilder.Sql(
                "UPDATE book SET normalized_title = regexp_replace(translate(lower(btrim(title)), 'áàâãäåāăąéèêëēėęěíìîïīįóòôõöōőúùûüūůűçćčñńśšşžźżýÿğ', 'aaaaaaaaaeeeeeeeeiiiiiiooooooouuuuuuucccnnssszzzyyg'), '\\s+', ' ', 'g');");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "normalized_title",
                table: "book");
        }
    }
}
