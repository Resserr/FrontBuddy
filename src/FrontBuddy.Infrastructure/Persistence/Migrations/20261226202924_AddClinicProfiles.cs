using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace FrontBuddy.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddClinicProfiles : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "ClinicProfiles",
                columns: table => new
                {
                    TenantId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    City = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: false),
                    Address = table.Column<string>(type: "nvarchar(300)", maxLength: 300, nullable: false),
                    MapLink = table.Column<string>(type: "nvarchar(2000)", maxLength: 2000, nullable: true),
                    ReceptionPhone = table.Column<string>(type: "nvarchar(16)", maxLength: 16, nullable: false),
                    SecondPhone = table.Column<string>(type: "nvarchar(16)", maxLength: 16, nullable: true),
                    EmergencyNumber = table.Column<string>(type: "nvarchar(6)", maxLength: 6, nullable: false),
                    UrgentMessage = table.Column<string>(type: "nvarchar(1000)", maxLength: 1000, nullable: false),
                    PrivacyNoticeLink = table.Column<string>(type: "nvarchar(2000)", maxLength: 2000, nullable: true),
                    CreatedOnUtc = table.Column<DateTime>(type: "datetime2", nullable: false),
                    UpdatedOnUtc = table.Column<DateTime>(type: "datetime2", nullable: true),
                    RowVersion = table.Column<byte[]>(type: "rowversion", rowVersion: true, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ClinicProfiles", x => x.TenantId);
                    table.ForeignKey(
                        name: "FK_ClinicProfiles_Tenants_TenantId",
                        column: x => x.TenantId,
                        principalTable: "Tenants",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "ClinicProfiles");
        }
    }
}
